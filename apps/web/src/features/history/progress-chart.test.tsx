import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressChart } from './progress-chart';

const points = [
  { date: '2026-12-01T09:00:00.000Z', value: 60 },
  { date: '2026-12-03T09:00:00.000Z', value: 62.5 },
  { date: '2026-12-05T09:00:00.000Z', value: 65 },
];

describe('ProgressChart', () => {
  it('AC-005-11: resume la evolución para lectores de pantalla y rotula el último valor', () => {
    render(<ProgressChart title="Carga máxima por sesión" unit="kg" points={points} />);
    const chart = screen.getByRole('img', { name: 'Carga máxima por sesión' });
    expect(chart).toHaveAccessibleDescription(
      'Carga máxima por sesión: de 60 kg el 1 dic a 65 kg el 5 dic, en 3 sesiones.',
    );
    expect(screen.getByText('65 kg')).toBeInTheDocument();
  });

  it('con el teclado muestra el valor exacto de cada sesión', () => {
    render(<ProgressChart title="Carga máxima por sesión" unit="kg" points={points} />);
    const chart = screen.getByRole('img', { name: 'Carga máxima por sesión' });
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    fireEvent.keyDown(chart, { key: 'ArrowRight' });
    expect(screen.getByText('62,5 kg')).toBeInTheDocument();
    // La fecha aparece en el eje y, además, en el indicador.
    expect(screen.getAllByText('3 dic')).toHaveLength(2);
    fireEvent.keyDown(chart, { key: 'Escape' });
    expect(screen.queryByText('62,5 kg')).not.toBeInTheDocument();
  });
});
