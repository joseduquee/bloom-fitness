import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert } from '../../components/ui/alert';
import { Card } from '../../components/ui/card';
import { Select } from '../../components/ui/input';
import { Spinner } from '../../components/ui/spinner';
import { errorMessage } from '../../lib/api';
import { formatDay, utcToMadrid } from '../../lib/dates';
import { historyQuery, progressExercisesQuery, progressQuery } from './api';
import { formatNumber } from './chart-scale';
import { HistorySessions } from './history-sessions';
import { ProgressChart } from './progress-chart';

const CHART_TITLES = [
  'Carga máxima por sesión',
  'Volumen por sesión (series × repeticiones × carga)',
] as const;

/** Histórico de un cliente: evolución por ejercicio y sesiones realizadas (HU-005-3). */
export function ClientHistory({ clientId }: { clientId: string }) {
  const sessions = useQuery(historyQuery(clientId));
  const exercises = useQuery(progressExercisesQuery(clientId));

  // Hasta saber si hay gráficas y cuántas sesiones hay no se pinta ninguna tarjeta: si se reservara un
  // hueco que luego sobra, la lista de sesiones saltaría hacia arriba (CLS, SC-005-2).
  if (sessions.isPending || exercises.isPending) {
    return (
      <div className="flex justify-center p-10">
        <Spinner label="Cargando el histórico" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="border-b border-slate-200 px-4 py-3 text-base font-semibold text-slate-900">
          Evolución
        </h2>
        <div className="p-4">
          {exercises.isError ? (
            <Alert>{errorMessage(exercises.error)}</Alert>
          ) : exercises.data.items.length === 0 ? (
            <p className="p-4 text-center text-sm text-slate-500">
              Las gráficas aparecerán cuando haya series registradas en alguna sesión terminada.
            </p>
          ) : (
            <ExerciseProgress
              clientId={clientId}
              options={exercises.data.items.map(({ id, name, sessions: count }) => ({
                id,
                sessions: count,
                label: `${name} (${count} ${count === 1 ? 'sesión' : 'sesiones'})`,
              }))}
            />
          )}
        </div>
      </Card>

      <Card>
        <h2 className="border-b border-slate-200 px-4 py-3 text-base font-semibold text-slate-900">
          Sesiones realizadas
        </h2>
        {sessions.isError ? (
          <div className="p-4">
            <Alert>{errorMessage(sessions.error)}</Alert>
          </div>
        ) : (
          <HistorySessions sessions={sessions.data.items} />
        )}
      </Card>
    </div>
  );
}

function ExerciseProgress({
  clientId,
  options,
}: {
  clientId: string;
  options: { id: string; label: string; sessions: number }[];
}) {
  const [exerciseId, setExerciseId] = useState(options[0]?.id ?? '');
  const [showTable, setShowTable] = useState(false);
  const progress = useQuery({ ...progressQuery(clientId, exerciseId), enabled: !!exerciseId });
  const points = progress.data?.points ?? [];
  // El número de sesiones ya viene en la lista: el aviso se decide antes de cargar los puntos.
  const singleSession = options.find((option) => option.id === exerciseId)?.sessions === 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Ejercicio"
          className="max-w-sm"
          value={exerciseId}
          onChange={(event) => setExerciseId(event.target.value)}
        >
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </Select>
        <button
          type="button"
          className="text-sm font-medium text-brand-700 hover:underline"
          aria-expanded={showTable}
          onClick={() => setShowTable((value) => !value)}
        >
          {showTable ? 'Ocultar la tabla' : 'Ver los datos en una tabla'}
        </button>
      </div>

      {singleSession && (
        <p className="text-sm text-slate-500">
          Con una sola sesión todavía no hay evolución que comparar.
        </p>
      )}
      {progress.isPending ? (
        <ChartsPlaceholder label="Cargando la evolución" />
      ) : progress.isError ? (
        <Alert>{errorMessage(progress.error)}</Alert>
      ) : (
        <>
          {/* Dos medidas con escalas distintas: dos gráficas, nunca un doble eje. */}
          <div className="grid gap-6 lg:grid-cols-2">
            <ProgressChart
              title={CHART_TITLES[0]}
              unit="kg"
              points={points.map((p) => ({ date: p.date, value: p.maxLoadKg }))}
            />
            <ProgressChart
              title={CHART_TITLES[1]}
              unit="kg"
              points={points.map((p) => ({ date: p.date, value: p.volumeKg }))}
            />
          </div>
          {showTable && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Evolución por sesión</caption>
                <thead className="border-b border-slate-200 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-3 py-2">
                      Fecha
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      Carga máxima
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      Volumen
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      Series
                    </th>
                    <th scope="col" className="px-3 py-2 text-right">
                      Repeticiones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {points.map((point) => (
                    <tr key={point.sessionId}>
                      <td className="px-3 py-2">{formatDay(utcToMadrid(point.date).day)}</td>
                      <td className="px-3 py-2 text-right">{formatNumber(point.maxLoadKg)} kg</td>
                      <td className="px-3 py-2 text-right">{formatNumber(point.volumeKg)} kg</td>
                      <td className="px-3 py-2 text-right">{point.sets}</td>
                      <td className="px-3 py-2 text-right">{point.reps}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Mientras cargan los puntos se reserva el mismo espacio que ocuparán las dos gráficas: los títulos reales
 * (en móvil el segundo ocupa dos líneas) y el alto del dibujo. Así la tarjeta no cambia de tamaño (CLS).
 */
function ChartsPlaceholder({ label }: { label: string }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {CHART_TITLES.map((title, index) => (
        <div key={title} className="space-y-2">
          <p className="text-sm font-semibold text-slate-900" aria-hidden="true">
            {title}
          </p>
          <div className="flex h-[240px] items-center justify-center">
            {index === 0 && <Spinner label={label} />}
          </div>
        </div>
      ))}
    </div>
  );
}
