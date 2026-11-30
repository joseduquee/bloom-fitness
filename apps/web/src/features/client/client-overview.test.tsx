import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RoutineCard, UpcomingCard } from './client-overview';

/** Los enlaces de TanStack Router necesitan un router alrededor. */
function withRouter(ui: React.ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => ui }),
    history: createMemoryHistory(),
  });
  return render(<RouterProvider router={router} />);
}

describe('área del cliente', () => {
  it('AC-005-13: muestra la rutina activa y destaca la próxima plantilla', async () => {
    withRouter(
      <RoutineCard
        routine={{
          id: '0f7e5c1a-5b6d-4c3e-9f2a-1b2c3d4e5f60',
          name: 'Fuerza',
          nextPosition: 1,
          templates: [
            {
              position: 0,
              id: '11111111-1111-4111-8111-111111111111',
              name: 'Pierna',
              exercises: [{ name: 'Sentadilla', sets: 4, reps: '6-8', targetLoadKg: 60 }],
            },
            {
              position: 1,
              id: '22222222-2222-4222-8222-222222222222',
              name: 'Empuje',
              exercises: [{ name: 'Press de banca', sets: 4, reps: '6-8', targetLoadKg: null }],
            },
          ],
        }}
      />,
    );
    expect(await screen.findByRole('heading', { name: 'Tu rutina: Fuerza' })).toBeInTheDocument();
    const days = screen.getAllByRole('listitem').filter((item) => item.querySelector('ul'));
    expect(
      within(days[1] as HTMLElement).getByText('Te toca en la próxima sesión'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Sentadilla/).parentElement).toHaveTextContent(
      'Sentadilla · 4 × 6-8 · 60 kg',
    );
  });

  it('AC-005-14: lista las próximas sesiones con fecha, hora y entrenador', async () => {
    withRouter(
      <UpcomingCard
        sessions={[
          {
            id: '0f7e5c1a-5b6d-4c3e-9f2a-1b2c3d4e5f60',
            startsAt: '2026-12-02T17:00:00.000Z',
            endsAt: '2026-12-02T18:00:00.000Z',
            status: 'SCHEDULED',
            trainer: {
              id: '11111111-1111-4111-8111-111111111111',
              firstName: 'Marcos',
              lastName: 'C',
              alias: null,
            },
          },
        ]}
      />,
    );
    expect(await screen.findByText('miércoles, 2 de diciembre de 2026')).toBeInTheDocument();
    expect(screen.getByText(/18:00–19:00 · con Marcos/)).toBeInTheDocument();
  });

  it('sin rutina ni sesiones lo dice claramente', async () => {
    withRouter(
      <>
        <RoutineCard routine={null} />
        <UpcomingCard sessions={[]} />
      </>,
    );
    expect(await screen.findByText(/Todavía no tienes una rutina activa/)).toBeInTheDocument();
    expect(screen.getByText('No tienes sesiones programadas.')).toBeInTheDocument();
  });
});
