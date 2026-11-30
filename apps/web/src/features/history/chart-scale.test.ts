import { describe, expect, it } from 'vitest';
import { labelIndexes, niceTicks } from './chart-scale';

describe('escala de las gráficas', () => {
  it('genera marcas redondas desde 0 que cubren el máximo', () => {
    expect(niceTicks(65)).toEqual([0, 20, 40, 60, 80]);
    expect(niceTicks(1080)).toEqual([0, 500, 1000, 1500]);
    expect(niceTicks(7)).toEqual([0, 2, 4, 6, 8]);
    expect(niceTicks(0)).toEqual([0, 1]);
  });

  it('rotula como mucho 6 fechas, incluidas la primera y la última', () => {
    expect(labelIndexes(3)).toEqual([0, 1, 2]);
    expect(labelIndexes(11)).toEqual([0, 2, 4, 6, 8, 10]);
  });
});
