/** Cálculo del SUS y del resumen de tareas (SC-005-4). Sin dependencias: lo usa `sus.ts`. */

/** Lee un CSV sencillo: separador coma, campos entre comillas con "" para escapar comillas. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (!header) return [];
  const keys = header.map((key) => key.trim());
  return body.map((cells) =>
    Object.fromEntries(keys.map((key, i) => [key, (cells[i] ?? '').trim()])),
  );
}

/**
 * Puntuación SUS de un participante (0-100). Impares: respuesta − 1; pares: 5 − respuesta;
 * la suma se multiplica por 2,5.
 */
export function susScore(answers: number[]): number {
  if (answers.length !== 10) throw new Error('El SUS tiene 10 respuestas');
  answers.forEach((value, i) => {
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      throw new Error(`La respuesta ${i + 1} debe ser un entero de 1 a 5 (es ${value})`);
    }
  });
  const sum = answers.reduce((total, value, i) => total + (i % 2 === 0 ? value - 1 : 5 - value), 0);
  return sum * 2.5;
}

export interface SusParticipant {
  participante: string;
  sus: number;
  comentario: string;
}

export interface SusSummary {
  participantes: SusParticipant[];
  media: number;
  desviacion: number;
  minimo: number;
  maximo: number;
  objetivo: number;
  cumple: boolean;
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const cell = (row: Record<string, string>, key: string) => row[key] ?? '';

/** Resumen del grupo a partir de las filas del CSV (columnas p1…p10). Ignora las filas vacías. */
export function summarizeSus(rows: Record<string, string>[], objective = 68): SusSummary {
  const participants = rows
    .filter((row) => cell(row, 'participante') && cell(row, 'p1'))
    .map((row): SusParticipant => {
      const participante = cell(row, 'participante');
      const answers = Array.from({ length: 10 }, (_, i) => Number(cell(row, `p${i + 1}`)));
      try {
        return { participante, sus: susScore(answers), comentario: cell(row, 'comentario') };
      } catch (error) {
        throw new Error(`${participante}: ${(error as Error).message}`, { cause: error });
      }
    });
  if (participants.length === 0) throw new Error('No hay respuestas en el CSV del SUS');
  const scores = participants.map((p) => p.sus);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  // Desviación típica muestral (n − 1): son unos pocos participantes de una población mayor.
  const sd =
    scores.length > 1
      ? Math.sqrt(scores.reduce((total, s) => total + (s - mean) ** 2, 0) / (scores.length - 1))
      : 0;
  return {
    participantes: participants,
    media: round1(mean),
    desviacion: round1(sd),
    minimo: Math.min(...scores),
    maximo: Math.max(...scores),
    objetivo: objective,
    cumple: mean >= objective,
  };
}

export interface TaskSummary {
  tarea: string;
  intentos: number;
  completadas: number;
  exito: number;
  segundosMedia: number | null;
  erroresMedia: number | null;
}

const YES = new Set(['si', 'sí', 's', '1', 'true', 'x', 'yes']);

/** Porcentaje de éxito, tiempo medio (solo de las completadas) y errores medios por tarea. */
export function summarizeTasks(rows: Record<string, string>[]): TaskSummary[] {
  const byTask = new Map<string, Record<string, string>[]>();
  for (const row of rows.filter((r) => cell(r, 'tarea') && cell(r, 'completada'))) {
    const task = cell(row, 'tarea');
    byTask.set(task, [...(byTask.get(task) ?? []), row]);
  }
  const mean = (values: number[]) =>
    values.length ? round1(values.reduce((a, b) => a + b, 0) / values.length) : null;
  return [...byTask.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
    .map(([task, attempts]) => {
      const done = attempts.filter((r) => YES.has(cell(r, 'completada').toLowerCase()));
      return {
        tarea: task,
        intentos: attempts.length,
        completadas: done.length,
        exito: Math.round((done.length / attempts.length) * 100),
        segundosMedia: mean(
          done.map((r) => Number(cell(r, 'segundos'))).filter((n) => Number.isFinite(n) && n > 0),
        ),
        erroresMedia: mean(
          attempts.map((r) => Number(cell(r, 'errores') || 0)).filter(Number.isFinite),
        ),
      };
    });
}
