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

/** Histórico de un cliente: evolución por ejercicio y sesiones realizadas (HU-005-3). */
export function ClientHistory({ clientId }: { clientId: string }) {
  const sessions = useQuery(historyQuery(clientId));
  const exercises = useQuery(progressExercisesQuery(clientId));

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="border-b border-slate-200 px-4 py-3 text-base font-semibold text-slate-900">
          Evolución
        </h2>
        <div className="p-4">
          {exercises.isPending ? (
            <div className="space-y-4">
              <div className="h-10" aria-hidden="true" />
              <ChartsPlaceholder label="Cargando ejercicios" />
            </div>
          ) : exercises.isError ? (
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
        {sessions.isPending ? (
          <div className="flex justify-center p-8">
            <Spinner label="Cargando sesiones" />
          </div>
        ) : sessions.isError ? (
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
  options: { id: string; label: string }[];
}) {
  const [exerciseId, setExerciseId] = useState(options[0]?.id ?? '');
  const [showTable, setShowTable] = useState(false);
  const progress = useQuery({ ...progressQuery(clientId, exerciseId), enabled: !!exerciseId });
  const points = progress.data?.points ?? [];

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

      {progress.isPending ? (
        <ChartsPlaceholder label="Cargando la evolución" />
      ) : progress.isError ? (
        <Alert>{errorMessage(progress.error)}</Alert>
      ) : (
        <>
          {/* Dos medidas con escalas distintas: dos gráficas, nunca un doble eje. */}
          <div className="grid gap-6 lg:grid-cols-2">
            <ProgressChart
              title="Carga máxima por sesión"
              unit="kg"
              points={points.map((p) => ({ date: p.date, value: p.maxLoadKg }))}
            />
            <ProgressChart
              title="Volumen por sesión (series × repeticiones × carga)"
              unit="kg"
              points={points.map((p) => ({ date: p.date, value: p.volumeKg }))}
            />
          </div>
          {points.length === 1 && (
            <p className="text-sm text-slate-500">
              Con una sola sesión todavía no hay evolución que comparar.
            </p>
          )}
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
 * Hueco del mismo alto que las dos gráficas (título + 240 px) mientras cargan, para que la tarjeta
 * no crezca de golpe y empuje lo que hay debajo (CLS, SC-005-2).
 */
function ChartsPlaceholder({ label }: { label: string }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex h-[268px] items-center justify-center">
        <Spinner label={label} />
      </div>
      <div className="h-[268px]" aria-hidden="true" />
    </div>
  );
}
