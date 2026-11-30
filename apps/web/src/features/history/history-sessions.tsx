import type { HistorySession } from '@bloom/shared';
import { Badge } from '../../components/ui/badge';
import { formatLongDay, utcToMadrid } from '../../lib/dates';
import { shortName } from '../sessions/people';
import { formatNumber } from './chart-scale';

const statusLabel = { PENDING: 'Incompleto', COMPLETED: 'Completado', SKIPPED: 'Omitido' } as const;
const statusTone = { PENDING: 'neutral', COMPLETED: 'success', SKIPPED: 'warning' } as const;

/** Sesiones realizadas con sus ejercicios y series (AC-005-10). */
export function HistorySessions({ sessions }: { sessions: HistorySession[] }) {
  if (sessions.length === 0) {
    return (
      <p className="p-8 text-center text-sm text-slate-500">
        Todavía no hay ninguna sesión terminada.
      </p>
    );
  }
  return (
    <ol className="divide-y divide-slate-100">
      {sessions.map((session) => {
        const start = utcToMadrid(session.startsAt);
        return (
          <li key={session.sessionId} className="space-y-3 px-4 py-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-semibold text-slate-900 first-letter:uppercase">
                {formatLongDay(start.day)}, {start.time}
              </h3>
              <p className="text-sm text-slate-500">
                {session.templateName ?? 'Sin plantilla'}
                {session.routineDay && ` · día ${session.routineDay}`} · con{' '}
                {shortName(session.trainer)}
              </p>
            </div>
            <ul className="space-y-2">
              {session.exercises.map((exercise) => (
                <li
                  key={exercise.position}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
                >
                  <span className="min-w-40 font-medium text-slate-800">
                    {exercise.exercise.name}
                  </span>
                  <Badge tone={statusTone[exercise.status]}>{statusLabel[exercise.status]}</Badge>
                  <span className="text-slate-600 tabular-nums">
                    {exercise.logs.length === 0
                      ? 'Sin series'
                      : exercise.logs
                          .map((log) => `${formatNumber(log.weightKg)} kg × ${log.reps}`)
                          .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
