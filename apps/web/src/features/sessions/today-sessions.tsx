import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Alert } from '../../components/ui/alert';
import { Card } from '../../components/ui/card';
import { Spinner } from '../../components/ui/spinner';
import { errorMessage } from '../../lib/api';
import { addDays, madridToUtcIso, today } from '../../lib/dates';
import { sessionsListQuery } from './api';
import { SessionCard } from './session-card';

/** Sesiones de hoy en el inicio del personal, con acceso directo a su panel. */
export function TodaySessions() {
  const day = today();
  const { data, isPending, isError, error } = useQuery(
    sessionsListQuery({
      from: madridToUtcIso(day, '00:00'),
      to: madridToUtcIso(addDays(day, 1), '00:00'),
    }),
  );
  const sessions = (data?.items ?? []).filter((session) => session.status !== 'CANCELLED');

  return (
    <Card>
      <header className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
        <h2 className="text-base font-semibold text-slate-900">Sesiones de hoy</h2>
        <Link to="/agenda" className="text-sm font-medium text-brand-700 hover:underline">
          Ver la agenda
        </Link>
      </header>
      <div className="space-y-3 p-4">
        {isPending ? (
          <div className="flex justify-center p-6">
            <Spinner label="Cargando las sesiones de hoy" />
          </div>
        ) : isError ? (
          <Alert>{errorMessage(error)}</Alert>
        ) : sessions.length === 0 ? (
          <p className="p-4 text-center text-sm text-slate-500">Hoy no hay sesiones programadas.</p>
        ) : (
          sessions.map((session) => (
            <Link
              key={session.id}
              to="/sesiones/$sessionId"
              params={{ sessionId: session.id }}
              className="block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            >
              <SessionCard session={session} onOpen={() => undefined} asContent />
            </Link>
          ))
        )}
      </div>
    </Card>
  );
}
