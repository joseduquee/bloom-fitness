/* eslint-disable no-console -- script de línea de comandos: su salida es la consola */
/**
 * Medición de calidad de las vistas principales (spec 005, SC-005-1 a SC-005-3).
 *
 * Para cada vista: Lighthouse (rendimiento y accesibilidad), LCP y CLS de Lighthouse, una aproximación de INP con la Event Timing API tras una interacción real, y axe-core
 * con las reglas WCAG 2.1 A y AA.
 *
 * Requisitos: el API arrancado y la web compilada y servida en modo producción:
 *   pnpm --filter @bloom/web build
 *   pnpm --filter @bloom/web preview          (http://localhost:4173)
 * y en apps/api/.env: CORS_ORIGINS=http://localhost:5173,http://localhost:4173
 *
 * Uso:  pnpm --filter @bloom/web quality            escritorio (1366 px, sin ralentizar)
 *       pnpm --filter @bloom/web quality --movil   móvil (390 px, red 4G lenta y CPU ×4 simuladas;
 *                                                  la pantalla de sala no se mide porque es una tele)
 */
import { AxeBuilder } from '@axe-core/playwright';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type BrowserContext, type Page } from 'playwright';

const { values: args } = parseArgs({
  // pnpm reenvía el `--` de `pnpm … script -- --opcion`: se descarta para que valgan las dos formas.
  args: process.argv.slice(2).filter((arg, i) => !(i === 0 && arg === '--')),
  options: {
    web: { type: 'string', default: 'http://localhost:4173' },
    api: { type: 'string', default: 'http://localhost:3000' },
    // Chrome instalado en el equipo. Con --browser-path se usa otro ejecutable.
    'browser-path': { type: 'string' },
    port: { type: 'string', default: '9333' },
    movil: { type: 'boolean', default: false },
    // Guarda también el informe completo de Lighthouse de cada vista (HTML), para revisar los detalles.
    informes: { type: 'boolean', default: false },
    out: { type: 'string', default: resolve(process.cwd(), '../../docs/metricas') },
  },
});

const WEB = args.web.replace(/\/+$/, '');
const API = args.api.replace(/\/+$/, '');
const PORT = Number(args.port);
const ACCOUNTS = {
  admin: { email: 'admin@bloom.test', password: 'BloomAdmin2026!' },
  coach: { email: 'entrenador@bloom.test', password: 'BloomCoach2026!' },
  client: { email: 'cliente@bloom.test', password: 'BloomCliente2026!' },
};
const MOBILE = args.movil;
const FORMAT = MOBILE ? 'movil' : 'escritorio';
const CATEGORIES = ['performance', 'accessibility'];
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function api<T>(
  path: string,
  token: string | null,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  if (!response.ok)
    throw new Error(
      `${init.method ?? 'GET'} ${path} → ${response.status}: ${await response.text()}`,
    );
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const tokenFor = async (account: { email: string; password: string }) =>
  (await api<{ accessToken: string }>('/auth/login', null, { method: 'POST', body: account }))
    .accessToken;

interface Fixture {
  coachToken: string;
  adminToken: string;
  sessionId: string;
  clientIds: string[];
  clientId: string;
  screenId: string;
  screenToken: string;
}

/** Una sesión en curso con series y una pantalla emparejada, para medir el panel y la tele con datos. */
async function prepare(): Promise<Fixture> {
  const coachToken = await tokenFor(ACCOUNTS.coach);
  const adminToken = await tokenFor(ACCOUNTS.admin);
  const clients = await api<{ items: { id: string; email: string }[] }>(
    '/users?role=CLIENT&status=ACTIVE&pageSize=100',
    coachToken,
  );
  const client = clients.items.find((c) => c.email === ACCOUNTS.client.email);
  if (!client) throw new Error('No está el cliente de demostración. Ejecuta antes `pnpm db:seed`.');
  const others = clients.items.filter((c) => c.id !== client.id).slice(0, 3);
  const templates = await api<{ items: { id: string }[] }>('/templates?pageSize=1', coachToken);
  const template = templates.items[0];
  if (!template) throw new Error('No hay plantillas. Ejecuta antes `pnpm db:seed`.');

  const clientIds = [client.id, ...others.map((c) => c.id)];
  const start = new Date(Date.UTC(2031, 0, 1) + Math.floor(Math.random() * 300 * 24) * 3_600_000);
  const session = await api<{ id: string }>('/sessions', coachToken, {
    method: 'POST',
    body: {
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 3_600_000).toISOString(),
      clientIds,
      notes: 'Sesión creada por el script de calidad',
    },
  });
  await api(`/sessions/${session.id}/start`, coachToken, {
    method: 'POST',
    body: { assignments: clientIds.map((clientId) => ({ clientId, templateId: template.id })) },
  });
  await api(`/sessions/${session.id}/attendees/${client.id}/exercises/0/sets/1`, coachToken, {
    method: 'PUT',
    body: { weightKg: 50, reps: 8 },
  });

  const pairing = await api<{ screen: { id: string }; code: string }>('/screens', adminToken, {
    method: 'POST',
    body: { name: 'Pantalla del script de calidad' },
  });
  const { token } = await api<{ token: string }>('/screens/pair', null, {
    method: 'POST',
    body: { code: pairing.code },
  });
  return {
    coachToken,
    adminToken,
    sessionId: session.id,
    clientIds,
    clientId: client.id,
    screenId: pairing.screen.id,
    screenToken: token,
  };
}

/** La sesión de prueba se cierra con todos ausentes para no ensuciar el histórico; la pantalla se revoca. */
async function cleanUp(fixture: Fixture) {
  for (const clientId of fixture.clientIds) {
    await api(
      `/sessions/${fixture.sessionId}/attendees/${clientId}/attendance`,
      fixture.coachToken,
      {
        method: 'PUT',
        body: { attendance: 'ABSENT' },
      },
    );
  }
  await api(`/sessions/${fixture.sessionId}/finish`, fixture.coachToken, { method: 'POST' });
  await api(`/screens/${fixture.screenId}/revoke`, fixture.adminToken, { method: 'POST' });
}

interface View {
  name: string;
  path: string;
  /** Selector que indica que la vista ya tiene sus datos. */
  ready: string;
  /** Interacción típica para medir la respuesta (aproximación de INP). */
  interact?: (page: Page) => Promise<void>;
}

/** Guarda la duración de la interacción más lenta que observa el navegador (Event Timing API). */
const INP_PROBE = `
  window.__maxInteraction = 0;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.interactionId) window.__maxInteraction = Math.max(window.__maxInteraction, entry.duration);
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  } catch {}
`;

interface Result {
  vista: string;
  ruta: string;
  rendimiento: number | null;
  accesibilidad: number | null;
  lcpMs: number | null;
  cls: number | null;
  tbtMs: number | null;
  inpAproxMs: number | null;
  axeErrores: number;
  axeDetalle: { regla: string; impacto: string | null; elementos: number; ayuda: string }[];
}

async function measure(context: BrowserContext, view: View): Promise<Result> {
  const url = `${WEB}${view.path}`;
  const page = await context.newPage();
  await page.goto(url);
  await page.waitForSelector(view.ready, { timeout: 15_000 });
  await page.waitForTimeout(500);

  const axe = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  let inp: number | null = null;
  if (view.interact) {
    await view.interact(page);
    await page.waitForTimeout(300);
    inp = Math.round(
      await page.evaluate(
        () => (window as unknown as { __maxInteraction: number }).__maxInteraction,
      ),
    );
  }
  await page.close();

  // Lighthouse abre su propia pestaña en el mismo perfil: conserva la sesión y el token de la pantalla.
  const run = await lighthouse(
    url,
    { port: PORT, output: 'html', logLevel: 'error', disableStorageReset: true },
    MOBILE
      ? { extends: 'lighthouse:default', settings: { onlyCategories: CATEGORIES } }
      : { ...desktopConfig, settings: { ...desktopConfig.settings, onlyCategories: CATEGORIES } },
  );
  if (args.informes && typeof run?.report === 'string') {
    const slug = view.name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const dir = resolve(args.out, 'lighthouse');
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(dir, `${FORMAT}-${slug}.html`), run.report);
  }
  const lhr = run?.lhr;
  const score = (id: string) => {
    const value = lhr?.categories[id]?.score;
    return typeof value === 'number' ? Math.round(value * 100) : null;
  };
  const metric = (id: string) => {
    const value = lhr?.audits[id]?.numericValue;
    return typeof value === 'number' ? value : null;
  };
  const lcp = metric('largest-contentful-paint');
  const cls = metric('cumulative-layout-shift');
  const tbt = metric('total-blocking-time');

  return {
    vista: view.name,
    ruta: view.path,
    rendimiento: score('performance'),
    accesibilidad: score('accessibility'),
    lcpMs: lcp === null ? null : Math.round(lcp),
    cls: cls === null ? null : Math.round(cls * 1000) / 1000,
    tbtMs: tbt === null ? null : Math.round(tbt),
    inpAproxMs: inp,
    axeErrores: axe.violations.length,
    axeDetalle: axe.violations.map((v) => ({
      regla: v.id,
      impacto: v.impact ?? null,
      elementos: v.nodes.length,
      ayuda: v.help,
    })),
  };
}

async function login(page: Page, account: { email: string; password: string }) {
  await page.goto(`${WEB}/login`);
  await page.getByLabel('Correo electrónico').fill(account.email);
  await page.getByLabel('Contraseña').fill(account.password);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL('**/inicio');
}

async function logout(page: Page) {
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await page.waitForURL('**/login');
}

function report(results: Result[]) {
  const ok = (value: number | null, check: (v: number) => boolean) =>
    value === null ? '—' : check(value) ? '✓' : '✗';
  const rows = results.map((r) => ({
    Vista: r.vista,
    Rend: r.rendimiento,
    Acces: r.accesibilidad,
    'LCP ms': r.lcpMs,
    CLS: r.cls,
    'TBT ms': r.tbtMs,
    'INP≈ ms': r.inpAproxMs ?? '—',
    axe: r.axeErrores,
  }));
  console.table(rows);
  const objectives = {
    'SC-005-1 Lighthouse ≥ 90 (rendimiento y accesibilidad)': results.every(
      (r) => (r.rendimiento ?? 0) >= 90 && (r.accesibilidad ?? 0) >= 90,
    ),
    'SC-005-2 LCP ≤ 2500 ms': results.every((r) => (r.lcpMs ?? Infinity) <= 2500),
    'SC-005-2 CLS ≤ 0,1': results.every((r) => (r.cls ?? Infinity) <= 0.1),
    'SC-005-2 INP ≤ 200 ms (aprox.)': results.every(
      (r) => r.inpAproxMs === null || r.inpAproxMs <= 200,
    ),
    'SC-005-3 0 errores axe A/AA': results.every((r) => r.axeErrores === 0),
  };
  console.table(objectives);
  for (const r of results.filter((x) => x.axeErrores > 0)) {
    console.log(`\naxe en ${r.vista}:`);
    for (const v of r.axeDetalle)
      console.log(`  - ${v.regla} (${v.impacto}, ${v.elementos}): ${v.ayuda}`);
  }

  const markdown = [
    `| Vista | Rendimiento | Accesibilidad | LCP | CLS | TBT | INP aprox. | Errores axe |`,
    `|---|---|---|---|---|---|---|---|`,
    ...results.map(
      (r) =>
        `| ${r.vista} | ${r.rendimiento ?? '—'} ${ok(r.rendimiento, (v) => v >= 90)} | ${r.accesibilidad ?? '—'} ${ok(r.accesibilidad, (v) => v >= 90)} | ${r.lcpMs === null ? '—' : r.lcpMs.toLocaleString('es-ES')} ms ${ok(r.lcpMs, (v) => v <= 2500)} | ${r.cls === null ? '—' : r.cls.toLocaleString('es-ES')} ${ok(r.cls, (v) => v <= 0.1)} | ${r.tbtMs ?? '—'} ms | ${r.inpAproxMs === null ? '—' : `${r.inpAproxMs} ms ${ok(r.inpAproxMs, (v) => v <= 200)}`} | ${r.axeErrores} ${r.axeErrores === 0 ? '✓' : '✗'} |`,
    ),
  ].join('\n');
  return { objectives, markdown };
}

async function main() {
  console.log(
    `Web: ${WEB} · API: ${API} · ${FORMAT}\nPreparando una sesión en curso y una pantalla emparejada…`,
  );
  const fixture = await prepare();
  const profile = await mkdtemp(join(tmpdir(), 'bloom-calidad-'));
  const context = await chromium.launchPersistentContext(profile, {
    headless: true,
    ...(args['browser-path'] ? { executablePath: args['browser-path'] } : { channel: 'chrome' }),
    viewport: MOBILE ? { width: 390, height: 844 } : { width: 1366, height: 900 },
    ...(MOBILE ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}),
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    args: [`--remote-debugging-port=${PORT}`],
  });
  await context.addInitScript(INP_PROBE);
  const results: Result[] = [];

  try {
    const page = context.pages()[0] ?? (await context.newPage());

    console.log('Inicio de sesión (sin usuario)…');
    results.push(
      await measure(context, {
        name: 'Inicio de sesión',
        path: '/login',
        ready: 'form',
        interact: async (p) => {
          await p.getByLabel('Correo electrónico').click();
          await p.keyboard.type('entrenador@bloom.test');
        },
      }),
    );

    await login(page, ACCOUNTS.coach);
    const coachViews: View[] = [
      { name: 'Inicio del entrenador', path: '/inicio', ready: 'text=Sesiones de hoy' },
      {
        name: 'Agenda',
        path: '/agenda',
        ready: 'text=Semana del',
        interact: async (p) => {
          await p.getByRole('button', { name: 'Día', exact: true }).click();
          await p.getByRole('button', { name: 'Semana', exact: true }).click();
        },
      },
      {
        name: 'Panel de la sesión',
        path: `/sesiones/${fixture.sessionId}`,
        ready: 'text=En directo',
        interact: async (p) => {
          await p.getByRole('button', { name: 'Cambiar carga o ejercicio' }).first().click();
        },
      },
      {
        name: 'Ejercicios',
        path: '/ejercicios',
        ready: 'table',
        interact: async (p) => {
          await p.getByLabel('Buscar por nombre').click();
          await p.keyboard.type('sentadilla');
        },
      },
      { name: 'Plantillas', path: '/plantillas', ready: 'text=ejercicios' },
      {
        name: 'Histórico (entrenador)',
        path: `/historico?cliente=${fixture.clientId}`,
        ready: 'text=Sesiones realizadas',
      },
    ];
    for (const view of coachViews) {
      console.log(`${view.name}…`);
      results.push(await measure(context, view));
    }
    await logout(page);

    await login(page, ACCOUNTS.client);
    for (const view of [
      { name: 'Inicio del cliente', path: '/inicio', ready: 'text=Próximas sesiones' },
      { name: 'Mi histórico', path: '/historico', ready: 'text=Sesiones realizadas' },
    ] satisfies View[]) {
      console.log(`${view.name}…`);
      results.push(await measure(context, view));
    }
    await logout(page);

    // La pantalla de sala, con la sesión en curso (solo en escritorio: es una tele).
    if (!MOBILE) {
      await page.goto(`${WEB}/tv`);
      await page.evaluate(
        (token) => window.localStorage.setItem('bloom.screenToken', token),
        fixture.screenToken,
      );
      console.log('Pantalla de sala…');
      results.push(
        await measure(context, { name: 'Pantalla de sala (/tv)', path: '/tv', ready: 'article' }),
      );
    }
  } finally {
    await context.close();
    await rm(profile, { recursive: true, force: true });
    await cleanUp(fixture);
  }

  const { objectives, markdown } = report(results);
  await mkdir(args.out, { recursive: true });
  const fecha = new Date().toISOString();
  const stamp = fecha.replace(/[:.]/g, '-');
  const base = resolve(args.out, `calidad-${FORMAT}-${stamp}`);
  const file = `${base}.json`;
  const data = {
    fecha,
    formato: FORMAT,
    web: WEB,
    api: API,
    vistas: results,
    objetivos: objectives,
  };
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
  await writeFile(`${base}.md`, `# Calidad (${FORMAT}) · ${fecha}\n\n${markdown}\n`);
  console.log(`\nResultado guardado en ${file} (y la tabla en .md)`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
