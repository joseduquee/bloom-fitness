import {
  routineDayLabel,
  sessionStatusLabels,
  type ClientOverview as Overview,
} from '@bloom/shared';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { CalendarDays, Dumbbell } from 'lucide-react';
import { Alert } from '../../components/ui/alert';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';
import { Spinner } from '../../components/ui/spinner';
import { errorMessage } from '../../lib/api';
import { cn } from '../../lib/cn';
import { formatLongDay, utcToMadrid } from '../../lib/dates';
import { overviewQuery } from '../history/api';
import { shortName } from '../sessions/people';

/** Área del cliente: rutina activa con la próxima plantilla y próximas sesiones (HU-005-4). */
export function ClientOverview() {
  const { data, isPending, isError, error } = useQuery(overviewQuery());

  if (isPending) {
    return (
      <div className="flex justify-center p-10">
        <Spinner label="Cargando tu entrenamiento" />
      </div>
    );
  }
  if (isError) return <Alert>{errorMessage(error)}</Alert>;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <RoutineCard routine={data.routine} />
      <UpcomingCard sessions={data.upcoming} />
    </div>
  );
}

/** AC-005-13. */
export function RoutineCard({ routine }: { routine: Overview['routine'] }) {
  return (
    <Card>
      <header className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
        <Dumbbell className="size-5 text-brand-700" aria-hidden="true" />
        <h2 className="text-base font-semibold text-slate-900">
          {routine ? `Tu rutina: ${routine.name}` : 'Tu rutina'}
        </h2>
      </header>
      {!routine ? (
        <p className="p-6 text-sm text-slate-600">
          Todavía no tienes una rutina activa. Tu entrenador te la asignará.
        </p>
      ) : (
        <ol className="divide-y divide-slate-100">
          {routine.templates.map((template) => {
            const next = template.position === routine.nextPosition;
            return (
              <li
                key={template.position}
                className={cn('space-y-2 px-6 py-4', next && 'bg-brand-50')}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-md bg-white font-semibold text-brand-900 ring-1 ring-brand-100">
                    {routineDayLabel(template.position)}
                  </span>
                  <span className="font-medium text-slate-900">{template.name}</span>
                  {next && <Badge tone="brand">Te toca en la próxima sesión</Badge>}
                </div>
                <ul className="space-y-1 pl-10 text-sm text-slate-600">
                  {template.exercises.map((exercise, index) => (
                    <li key={index}>
                      <span className="text-slate-800">{exercise.name}</span> · {exercise.sets} ×{' '}
                      {exercise.reps}
                      {exercise.targetLoadKg !== null && ` · ${exercise.targetLoadKg} kg`}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      )}
      <footer className="border-t border-slate-200 px-6 py-3">
        <Link to="/historico" className="text-sm font-medium text-brand-700 hover:underline">
          Ver mi histórico y mi evolución
        </Link>
      </footer>
    </Card>
  );
}

/** AC-005-14. */
export function UpcomingCard({ sessions }: { sessions: Overview['upcoming'] }) {
  return (
    <Card>
      <header className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
        <CalendarDays className="size-5 text-brand-700" aria-hidden="true" />
        <h2 className="text-base font-semibold text-slate-900">Próximas sesiones</h2>
      </header>
      {sessions.length === 0 ? (
        <p className="p-6 text-sm text-slate-600">No tienes sesiones programadas.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {sessions.map((session) => {
            const start = utcToMadrid(session.startsAt);
            return (
              <li key={session.id} className="space-y-1 px-6 py-3 text-sm">
                <p className="font-medium text-slate-900 first-letter:uppercase">
                  {formatLongDay(start.day)}
                </p>
                <p className="flex flex-wrap items-center gap-2 text-slate-600">
                  {start.time}–{utcToMadrid(session.endsAt).time} · con {shortName(session.trainer)}
                  {session.status === 'IN_PROGRESS' && (
                    <Badge tone="success">{sessionStatusLabels[session.status]}</Badge>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
