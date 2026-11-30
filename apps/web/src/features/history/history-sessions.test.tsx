import type { HistorySession } from '@bloom/shared';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HistorySessions } from './history-sessions';

const session: HistorySession = {
  sessionId: '0f7e5c1a-5b6d-4c3e-9f2a-1b2c3d4e5f60',
  startsAt: '2026-12-01T17:00:00.000Z',
  trainer: {
    id: '11111111-1111-4111-8111-111111111111',
    firstName: 'Marcos',
    lastName: 'C',
    alias: null,
  },
  templateName: 'Día A · Pierna',
  routineDay: 'A',
  exercises: [
    {
      position: 0,
      exercise: { id: '22222222-2222-4222-8222-222222222222', name: 'Sentadilla' },
      sets: 2,
      reps: '8',
      targetLoadKg: 60,
      status: 'COMPLETED',
      logs: [
        { setNumber: 1, weightKg: 60, reps: 8, rpe: null },
        { setNumber: 2, weightKg: 62.5, reps: 7, rpe: 9 },
      ],
    },
    {
      position: 1,
      exercise: { id: '33333333-3333-4333-8333-333333333333', name: 'Plancha' },
      sets: 3,
      reps: '40 s',
      targetLoadKg: null,
      status: 'SKIPPED',
      logs: [],
    },
  ],
};

describe('HistorySessions', () => {
  it('AC-005-10: muestra cada sesión con sus ejercicios y series en hora de Madrid', () => {
    render(<HistorySessions sessions={[session]} />);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent(
      'martes, 1 de diciembre de 2026, 18:00',
    );
    expect(screen.getByText(/Día A · Pierna · día A · con Marcos/)).toBeInTheDocument();
    expect(screen.getByText('60 kg × 8 · 62,5 kg × 7')).toBeInTheDocument();
    expect(screen.getByText('Omitido')).toBeInTheDocument();
    expect(screen.getByText('Sin series')).toBeInTheDocument();
  });

  it('avisa cuando aún no hay sesiones', () => {
    render(<HistorySessions sessions={[]} />);
    expect(screen.getByText('Todavía no hay ninguna sesión terminada.')).toBeInTheDocument();
  });
});
