import { Role } from '@bloom/shared';
import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { z } from 'zod';
import { Alert } from '../../components/ui/alert';
import { Page } from '../../components/page';
import { requireRole } from '../../features/auth/require-role';
import { useSession } from '../../features/auth/session-store';
import { historyQuery } from '../../features/history/api';
import { ClientHistory } from '../../features/history/client-history';
import { fullName } from '../../features/sessions/people';

const searchSchema = z.object({ cliente: z.uuid().optional().catch(undefined) });

export const Route = createFileRoute('/_app/historico')({
  validateSearch: (search) => searchSchema.parse(search),
  beforeLoad: () => requireRole(Role.ADMIN, Role.TRAINER, Role.CLIENT),
  component: HistoryPage,
});

/** Histórico de un cliente (HU-005-3). El cliente ve el suyo; el personal elige a quién. */
function HistoryPage() {
  const me = useSession((state) => state.user);
  const { cliente } = Route.useSearch();
  const isClient = me?.role === Role.CLIENT;
  const clientId = isClient ? me.id : cliente;
  const history = useQuery({ ...historyQuery(clientId ?? ''), enabled: !!clientId && !isClient });

  if (!clientId) {
    return (
      <Page title="Histórico">
        <Alert tone="info">
          Elige un cliente en{' '}
          <Link to="/usuarios" className="font-medium underline">
            Clientes
          </Link>{' '}
          y pulsa «Ver histórico».
        </Alert>
      </Page>
    );
  }

  return (
    <Page
      title={
        isClient
          ? 'Mi histórico'
          : history.data
            ? `Histórico de ${fullName(history.data.client)}`
            : 'Histórico'
      }
      description={
        isClient ? (
          'Tus sesiones y cómo evolucionan tus cargas.'
        ) : (
          <Link
            to="/usuarios/$userId"
            params={{ userId: clientId }}
            className="inline-flex items-center gap-1 text-brand-700 hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Volver a la ficha del cliente
          </Link>
        )
      }
    >
      <ClientHistory clientId={clientId} />
    </Page>
  );
}
