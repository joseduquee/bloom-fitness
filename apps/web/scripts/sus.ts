/* eslint-disable no-console -- script de línea de comandos: su salida es la consola */
/**
 * Resultado de la prueba de usabilidad con entrenadores (SC-005-4). Ver docs/sus/README.md.
 *
 * Uso:  pnpm --filter @bloom/web sus
 *       pnpm --filter @bloom/web sus --sus ruta/sus.csv --tareas ruta/tareas.csv
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { parseCsv, summarizeSus, summarizeTasks } from './sus-score';

const docs = resolve(process.cwd(), '../../docs');
const { values: args } = parseArgs({
  // pnpm reenvía el `--` de `pnpm … script -- --opcion`: se descarta para que valgan las dos formas.
  args: process.argv.slice(2).filter((arg, i) => !(i === 0 && arg === '--')),
  options: {
    sus: { type: 'string', default: resolve(docs, 'sus/respuestas-sus.csv') },
    tareas: { type: 'string', default: resolve(docs, 'sus/respuestas-tareas.csv') },
    out: { type: 'string', default: resolve(docs, 'metricas') },
  },
});

/** Número con coma decimal, como en el resto de la memoria. */
const es = (value: number | null) =>
  value === null ? '—' : value.toLocaleString('es-ES', { maximumFractionDigits: 1 });

async function main() {
  if (!existsSync(args.sus)) {
    throw new Error(
      `No encuentro ${args.sus}. Copia docs/sus/plantilla-sus.csv a respuestas-sus.csv y rellénalo.`,
    );
  }
  const sus = summarizeSus(parseCsv(await readFile(args.sus, 'utf8')));
  const tasks = existsSync(args.tareas)
    ? summarizeTasks(parseCsv(await readFile(args.tareas, 'utf8')))
    : [];

  console.table(
    sus.participantes.map(({ participante, sus: score }) => ({ participante, SUS: score })),
  );
  console.log(
    `SUS medio ${sus.media} (desv. ${sus.desviacion}, mín. ${sus.minimo}, máx. ${sus.maximo}, n = ${sus.participantes.length}) · objetivo ≥ ${sus.objetivo}: ${sus.cumple ? 'se cumple' : 'NO se cumple'}`,
  );
  if (tasks.length) console.table(tasks);

  const markdown = [
    `| Participante | SUS | Comentario |`,
    `|---|---|---|`,
    ...sus.participantes.map((p) => `| ${p.participante} | ${es(p.sus)} | ${p.comentario} |`),
    '',
    `**SUS medio: ${es(sus.media)}** (desviación ${es(sus.desviacion)}, mínimo ${es(sus.minimo)}, máximo ${es(sus.maximo)}, n = ${sus.participantes.length}). Objetivo ≥ ${sus.objetivo}: ${sus.cumple ? '✓' : '✗'}`,
    ...(tasks.length
      ? [
          '',
          `| Tarea | Éxito | Tiempo medio | Errores medios |`,
          `|---|---|---|---|`,
          ...tasks.map(
            (t) =>
              `| ${t.tarea} | ${t.completadas}/${t.intentos} (${t.exito} %) | ${t.segundosMedia === null ? '—' : `${es(t.segundosMedia)} s`} | ${es(t.erroresMedia)} |`,
          ),
        ]
      : []),
  ].join('\n');

  await mkdir(args.out, { recursive: true });
  const fecha = new Date().toISOString();
  const base = resolve(args.out, `sus-${fecha.replace(/[:.]/g, '-')}`);
  await writeFile(`${base}.json`, `${JSON.stringify({ fecha, sus, tareas: tasks }, null, 2)}\n`);
  await writeFile(`${base}.md`, `# Usabilidad · ${fecha}\n\n${markdown}\n`);
  console.log(`\nResultado guardado en ${base}.json (y la tabla en .md)`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
