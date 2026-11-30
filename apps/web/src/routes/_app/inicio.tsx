import { Role } from '@bloom/shared';
import { createFileRoute } from '@tanstack/react-router';
import { ApiStatus } from '../../components/api-status';
import { Page } from '../../components/page';
import { useSession } from '../../features/auth/session-store';
import { ClientOverview } from '../../features/client/client-overview';
import { TodaySessions } from '../../features/sessions/today-sessions';

export const Route = createFileRoute('/_app/inicio')({
  component: HomePage,
});

/** Inicio: el cliente ve su entrenamiento (HU-005-4); el personal, las sesiones de hoy. */
function HomePage() {
  const user = useSession((state) => state.user);
  const isClient = user?.role === Role.CLIENT;
  return (
    <Page
      title={`Hola, ${user?.alias ?? user?.firstName ?? ''}`}
      description={
        isClient ? 'Tu rutina y tus próximas sesiones.' : 'Lo que pasa hoy en el centro.'
      }
    >
      {isClient ? (
        <ClientOverview />
      ) : (
        <div className="space-y-6">
          <TodaySessions />
          <ApiStatus />
        </div>
      )}
    </Page>
  );
}
