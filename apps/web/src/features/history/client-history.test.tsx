import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClientHistory } from './client-history';

const clientId = '0c4f7a0e-8f3a-4a52-9a7b-3f1f0f6d2b10';
const exerciseId = '6a1f4b2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b';
const client = { id: clientId, firstName: 'Lucía', lastName: 'Martín', alias: null };

const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)));

/** Respuestas del API por ruta; las que se pasan como `pending` no llegan hasta que se resuelven. */
function stubApi(routes: Record<string, () => Promise<Response>>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string) => {
      const path = new URL(input).pathname;
      const route = routes[path];
      if (!route) throw new Error(`Ruta sin simular: ${path}`);
      return route();
    }),
  );
}

function renderHistory() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ClientHistory clientId={clientId} />
    </QueryClientProvider>,
  );
}

describe('ClientHistory', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('no pinta las tarjetas hasta tener las dos listas, así no saltan al cargar (CLS)', async () => {
    let release: () => void = () => {};
    const exercisesReady = new Promise<void>((resolve) => (release = resolve));
    stubApi({
      [`/clients/${clientId}/history`]: () => json({ client, items: [] }),
      [`/clients/${clientId}/progress`]: () => exercisesReady.then(() => json({ items: [] })),
    });
    renderHistory();

    expect(await screen.findByText('Cargando el histórico')).toBeInTheDocument();
    expect(screen.queryByText('Sesiones realizadas')).not.toBeInTheDocument();

    release();
    expect(await screen.findByText('Sesiones realizadas')).toBeInTheDocument();
    expect(screen.getByText(/Las gráficas aparecerán/)).toBeInTheDocument();
    expect(screen.getByText('Todavía no hay ninguna sesión terminada.')).toBeInTheDocument();
  });

  it('con una sola sesión avisa antes de cargar los puntos y reserva el sitio de las gráficas', async () => {
    let release: () => void = () => {};
    const pointsReady = new Promise<void>((resolve) => (release = resolve));
    stubApi({
      [`/clients/${clientId}/history`]: () => json({ client, items: [] }),
      [`/clients/${clientId}/progress`]: () =>
        json({
          items: [
            {
              id: exerciseId,
              name: 'Sentadilla',
              sessions: 1,
              lastDate: '2026-11-20T17:00:00.000Z',
            },
          ],
        }),
      [`/clients/${clientId}/progress/${exerciseId}`]: () =>
        pointsReady.then(() =>
          json({
            exercise: { id: exerciseId, name: 'Sentadilla' },
            points: [
              {
                sessionId: '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e',
                date: '2026-11-20T17:00:00.000Z',
                maxLoadKg: 60,
                volumeKg: 1200,
                sets: 3,
                reps: 20,
              },
            ],
          }),
        ),
    });
    renderHistory();

    expect(await screen.findByText(/Con una sola sesión/)).toBeInTheDocument();
    expect(screen.getByText('Cargando la evolución')).toBeInTheDocument();
    expect(screen.getByText('Carga máxima por sesión')).toBeInTheDocument();

    release();
    expect(await screen.findByRole('img', { name: 'Carga máxima por sesión' })).toBeInTheDocument();
    expect(screen.getByText(/Con una sola sesión/)).toBeInTheDocument();
  });
});
