/**
 * Marcas del eje Y redondas que empiezan en 0 y cubren el valor máximo (0, 20, 40, 60…).
 * El paso se elige entre 1, 2 y 5 por potencias de 10 para no tener más de `target` + 1 marcas.
 */
export function niceTicks(max: number, target = 4): number[] {
  if (!Number.isFinite(max) || max <= 0) return [0, 1];
  const rough = max / target;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((factor) => factor * power >= rough) ?? 10) * power;
  const ticks: number[] = [];
  for (let value = 0; value < max + step; value += step) {
    ticks.push(Math.round(value * 1000) / 1000);
    if (value >= max) break;
  }
  return ticks;
}

/** Índices de las fechas que se rotulan en el eje X: como mucho `max`, siempre la primera y la última. */
export function labelIndexes(count: number, max = 6): number[] {
  if (count <= max) return Array.from({ length: count }, (_, index) => index);
  const step = (count - 1) / (max - 1);
  return Array.from({ length: max }, (_, index) => Math.round(index * step));
}

/** 12345.5 → «12.345,5». */
export function formatNumber(value: number): string {
  return value.toLocaleString('es-ES', { maximumFractionDigits: 2 });
}
