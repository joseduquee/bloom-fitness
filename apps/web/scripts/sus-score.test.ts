import { describe, expect, it } from 'vitest';
import { parseCsv, summarizeSus, summarizeTasks, susScore } from './sus-score';

describe('susScore', () => {
  it('da 100 con la respuesta ideal y 0 con la peor', () => {
    expect(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toBe(100);
    expect(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5])).toBe(0);
  });

  it('da 50 si todo es neutro y calcula un caso intermedio', () => {
    expect(susScore([3, 3, 3, 3, 3, 3, 3, 3, 3, 3])).toBe(50);
    // (3+3+3+3+2) impares + (3+3+3+2+3) pares = 28 → 70
    expect(susScore([4, 2, 4, 2, 4, 2, 4, 3, 3, 2])).toBe(70);
  });

  it('rechaza respuestas fuera de la escala o incompletas', () => {
    expect(() => susScore([6, 1, 5, 1, 5, 1, 5, 1, 5, 1])).toThrow('respuesta 1');
    expect(() => susScore([5, 1, 5])).toThrow('10 respuestas');
  });
});

describe('parseCsv', () => {
  it('respeta las comillas, las comas dentro de un campo y el BOM de Excel', () => {
    const rows = parseCsv('\uFEFFparticipante,comentario\r\nE1,"Bien, pero ""lento"""\r\n\r\n');
    expect(rows).toEqual([{ participante: 'E1', comentario: 'Bien, pero "lento"' }]);
  });
});

describe('summarizeSus', () => {
  it('calcula la media, la desviación y si se cumple el objetivo, ignorando filas vacías', () => {
    const row = (participante: string, answers: number[]) => ({
      participante,
      ...Object.fromEntries(answers.map((v, i) => [`p${i + 1}`, String(v)])),
    });
    const summary = summarizeSus([
      row('E1', [5, 1, 5, 1, 5, 1, 5, 1, 5, 1]),
      row('E2', [3, 3, 3, 3, 3, 3, 3, 3, 3, 3]),
      { participante: 'E3', p1: '' },
    ]);
    expect(summary.participantes.map((p) => p.sus)).toEqual([100, 50]);
    expect(summary.media).toBe(75);
    expect(summary.desviacion).toBe(35.4);
    expect(summary.cumple).toBe(true);
  });

  it('indica qué participante tiene un error', () => {
    expect(() => summarizeSus([{ participante: 'E4', p1: '9' }])).toThrow('E4');
  });
});

describe('summarizeTasks', () => {
  it('da el porcentaje de éxito y el tiempo medio de las completadas', () => {
    const tasks = summarizeTasks([
      { tarea: 'T2', completada: 'sí', segundos: '40', errores: '1' },
      { tarea: 'T10', completada: 'no', segundos: '120', errores: '3' },
      { tarea: 'T2', completada: 'no', segundos: '200', errores: '2' },
      { tarea: 'T1', completada: '', segundos: '', errores: '' },
    ]);
    expect(tasks).toEqual([
      { tarea: 'T2', intentos: 2, completadas: 1, exito: 50, segundosMedia: 40, erroresMedia: 1.5 },
      { tarea: 'T10', intentos: 1, completadas: 0, exito: 0, segundosMedia: null, erroresMedia: 3 },
    ]);
  });
});
