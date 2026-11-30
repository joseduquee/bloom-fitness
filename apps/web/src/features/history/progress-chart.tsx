import { useEffect, useId, useRef, useState } from 'react';
import { formatDay, utcToMadrid } from '../../lib/dates';
import { formatNumber, labelIndexes, niceTicks } from './chart-scale';

export interface ChartPoint {
  date: string;
  value: number;
}

interface ProgressChartProps {
  title: string;
  /** Texto que acompaña a cada valor, por ejemplo «kg». */
  unit: string;
  points: ChartPoint[];
}

// Alto fijo; el ancho es el real del contenedor para que el texto no se encoja al escalar.
const H = 240;
// El margen derecho deja sitio al valor final rotulado (por ejemplo, «1.307,5 kg»).
const M = { top: 16, right: 84, bottom: 32, left: 52 };
const PLOT_H = H - M.top - M.bottom;

/** Ancho del elemento en píxeles. Sin ResizeObserver (pruebas), usa el valor inicial. */
function useWidth<T extends HTMLElement>(initial: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

const shortDay = (iso: string) => formatDay(utcToMadrid(iso).day).replace(/ \d{4}$/, '');

/**
 * Gráfica de líneas de una sola serie (AC-005-11). Una sola serie no necesita leyenda: el título la
 * nombra. Línea de 2 px, puntos de 8 px con anillo del color del fondo, rejilla tenue, valor final
 * rotulado y un indicador que sigue al puntero o a las flechas del teclado con el valor exacto.
 */
export function ProgressChart({ title, unit, points }: ProgressChartProps) {
  const titleId = useId();
  const [active, setActive] = useState<number | null>(null);
  const [containerRef, measured] = useWidth<HTMLDivElement>(640);

  if (points.length === 0) return null;

  const W = Math.max(measured, 280);
  const PLOT_W = W - M.left - M.right;

  const ticks = niceTicks(Math.max(...points.map((p) => p.value)));
  const top = ticks.at(-1) ?? 1;
  const x = (index: number) =>
    M.left + (points.length === 1 ? PLOT_W / 2 : (index / (points.length - 1)) * PLOT_W);
  const y = (value: number) => M.top + PLOT_H - (value / top) * PLOT_H;
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(p.value)}`).join(' ');
  const last = points.length - 1;
  const lastPoint = points[last] as ChartPoint;
  const first = points[0] as ChartPoint;
  const summary =
    points.length === 1
      ? `${title}: ${formatNumber(first.value)} ${unit} el ${shortDay(first.date)}.`
      : `${title}: de ${formatNumber(first.value)} ${unit} el ${shortDay(first.date)} a ${formatNumber(lastPoint.value)} ${unit} el ${shortDay(lastPoint.date)}, en ${points.length} sesiones.`;
  const hovered = active === null ? null : points[active];

  const nearest = (clientX: number, rect: DOMRect) => {
    const svgX = ((clientX - rect.left) / rect.width) * W;
    if (points.length === 1) return 0;
    const index = Math.round(((svgX - M.left) / PLOT_W) * last);
    return Math.min(Math.max(index, 0), last);
  };

  return (
    <figure className="space-y-2">
      <figcaption id={titleId} className="text-sm font-semibold text-slate-900">
        {title}
      </figcaption>
      <div
        ref={containerRef}
        className="relative rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
        tabIndex={0}
        role="img"
        aria-labelledby={titleId}
        aria-describedby={`${titleId}-summary`}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') setActive((i) => Math.min((i ?? -1) + 1, last));
          else if (event.key === 'ArrowLeft') setActive((i) => Math.max((i ?? last + 1) - 1, 0));
          else if (event.key === 'Escape') setActive(null);
        }}
        onBlur={() => setActive(null)}
      >
        <p id={`${titleId}-summary`} className="sr-only">
          {summary}
        </p>
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          className="block max-w-full"
          aria-hidden="true"
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={M.left}
                x2={W - M.right}
                y1={y(tick)}
                y2={y(tick)}
                className="stroke-slate-200"
                strokeWidth={1}
              />
              <text
                x={M.left - 8}
                y={y(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-slate-500 text-[11px] tabular-nums"
              >
                {formatNumber(tick)}
              </text>
            </g>
          ))}
          {labelIndexes(points.length).map((index) => (
            <text
              key={index}
              x={x(index)}
              y={H - 10}
              textAnchor="middle"
              className="fill-slate-500 text-[11px]"
            >
              {shortDay((points[index] as ChartPoint).date)}
            </text>
          ))}

          {hovered && active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={M.top}
              y2={M.top + PLOT_H}
              className="stroke-slate-400"
              strokeWidth={1}
            />
          )}
          <path
            d={path}
            fill="none"
            className="stroke-brand-600"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map((point, index) => (
            <circle
              key={index}
              cx={x(index)}
              cy={y(point.value)}
              r={index === active ? 6 : 4}
              className="fill-brand-600 stroke-white"
              strokeWidth={2}
            />
          ))}
          {/* Solo se rotula el último valor; el resto está en el indicador y en la tabla. */}
          <text
            x={x(last) + 10}
            y={y(lastPoint.value)}
            dominantBaseline="middle"
            className="fill-slate-900 text-[12px] font-semibold tabular-nums"
          >
            {formatNumber(lastPoint.value)} {unit}
          </text>

          <rect
            x={M.left - 12}
            y={M.top}
            width={PLOT_W + 24}
            height={PLOT_H}
            fill="transparent"
            onPointerMove={(event) =>
              setActive(
                nearest(
                  event.clientX,
                  (event.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect(),
                ),
              )
            }
            onPointerLeave={() => setActive(null)}
          />
        </svg>

        {hovered && active !== null && (
          <div
            className="pointer-events-none absolute top-2 -translate-x-1/2 rounded-lg bg-white px-3 py-2 text-sm whitespace-nowrap shadow-md ring-1 ring-slate-200"
            style={{ left: `${Math.min(Math.max((x(active) / W) * 100, 12), 88)}%` }}
          >
            <p className="font-semibold text-slate-900 tabular-nums">
              {formatNumber(hovered.value)} {unit}
            </p>
            <p className="text-xs text-slate-500">{shortDay(hovered.date)}</p>
          </div>
        )}
      </div>
    </figure>
  );
}
