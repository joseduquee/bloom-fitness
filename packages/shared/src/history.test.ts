import { describe, expect, it } from 'vitest';
import { progressMetrics } from './history';

describe('métricas de evolución', () => {
  it('AC-005-11: carga máxima y volumen (series × repeticiones × carga)', () => {
    expect(
      progressMetrics([
        { weightKg: 60, reps: 10 },
        { weightKg: 62.5, reps: 8 },
        { weightKg: 62.5, reps: 7 },
      ]),
    ).toEqual({ maxLoadKg: 62.5, volumeKg: 600 + 500 + 437.5, sets: 3, reps: 25 });
  });

  it('sin series todo es cero', () => {
    expect(progressMetrics([])).toEqual({ maxLoadKg: 0, volumeKg: 0, sets: 0, reps: 0 });
  });
});
