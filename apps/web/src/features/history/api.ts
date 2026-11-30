import {
  clientHistorySchema,
  clientOverviewSchema,
  exerciseProgressSchema,
  progressExercisesSchema,
} from '@bloom/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';

export const historyKeys = {
  all: ['history'] as const,
  sessions: (clientId: string) => [...historyKeys.all, clientId, 'sessions'] as const,
  exercises: (clientId: string) => [...historyKeys.all, clientId, 'exercises'] as const,
  progress: (clientId: string, exerciseId: string) =>
    [...historyKeys.all, clientId, 'progress', exerciseId] as const,
  overview: ['me', 'overview'] as const,
};

export const historyQuery = (clientId: string) =>
  queryOptions({
    queryKey: historyKeys.sessions(clientId),
    queryFn: () => apiFetch(`/clients/${clientId}/history`, clientHistorySchema),
  });

export const progressExercisesQuery = (clientId: string) =>
  queryOptions({
    queryKey: historyKeys.exercises(clientId),
    queryFn: () => apiFetch(`/clients/${clientId}/progress`, progressExercisesSchema),
  });

export const progressQuery = (clientId: string, exerciseId: string) =>
  queryOptions({
    queryKey: historyKeys.progress(clientId, exerciseId),
    queryFn: () => apiFetch(`/clients/${clientId}/progress/${exerciseId}`, exerciseProgressSchema),
  });

export const overviewQuery = () =>
  queryOptions({
    queryKey: historyKeys.overview,
    queryFn: () => apiFetch('/me/overview', clientOverviewSchema),
  });
