import { z } from 'zod';
import { liveExerciseStatusSchema, setLogSchema } from './live';
import { sessionPersonSchema, sessionStatusSchema } from './sessions';

/** Spec 005 · Histórico y área del cliente. */

/** Una sesión realizada por el cliente (AC-005-10). */
export const historySessionSchema = z.object({
  sessionId: z.uuid(),
  startsAt: z.iso.datetime(),
  trainer: sessionPersonSchema,
  templateName: z.string().nullable(),
  routineDay: z.string().nullable(),
  exercises: z.array(
    z.object({
      position: z.number().int(),
      exercise: z.object({ id: z.uuid(), name: z.string() }),
      sets: z.number().int(),
      reps: z.string(),
      targetLoadKg: z.number().nullable(),
      status: liveExerciseStatusSchema,
      logs: z.array(setLogSchema),
    }),
  ),
});
export type HistorySession = z.infer<typeof historySessionSchema>;

export const clientHistorySchema = z.object({
  client: sessionPersonSchema,
  items: z.array(historySessionSchema),
});
export type ClientHistory = z.infer<typeof clientHistorySchema>;

/** Ejercicios con series registradas, para elegir cuál ver en la gráfica. */
export const progressExercisesSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      sessions: z.number().int().positive(),
      lastDate: z.iso.datetime(),
    }),
  ),
});
export type ProgressExercises = z.infer<typeof progressExercisesSchema>;

export const progressPointSchema = z.object({
  sessionId: z.uuid(),
  date: z.iso.datetime(),
  maxLoadKg: z.number(),
  volumeKg: z.number(),
  sets: z.number().int(),
  reps: z.number().int(),
});
export type ProgressPoint = z.infer<typeof progressPointSchema>;

/** AC-005-11: evolución de un ejercicio, de la sesión más antigua a la más reciente. */
export const exerciseProgressSchema = z.object({
  exercise: z.object({ id: z.uuid(), name: z.string() }),
  points: z.array(progressPointSchema),
});
export type ExerciseProgress = z.infer<typeof exerciseProgressSchema>;

/**
 * Métricas de un ejercicio en una sesión (AC-005-11): carga máxima y volumen,
 * que es la suma de repeticiones × carga de cada serie.
 */
export function progressMetrics(logs: { weightKg: number; reps: number }[]) {
  return {
    maxLoadKg: logs.reduce((max, log) => Math.max(max, log.weightKg), 0),
    volumeKg: Math.round(logs.reduce((sum, log) => sum + log.weightKg * log.reps, 0) * 100) / 100,
    sets: logs.length,
    reps: logs.reduce((sum, log) => sum + log.reps, 0),
  };
}

/** AC-005-13 y AC-005-14: lo que ve el cliente al entrar. */
export const clientOverviewSchema = z.object({
  routine: z
    .object({
      id: z.uuid(),
      name: z.string(),
      templates: z.array(
        z.object({
          position: z.number().int(),
          id: z.uuid(),
          name: z.string(),
          exercises: z.array(
            z.object({
              name: z.string(),
              sets: z.number().int(),
              reps: z.string(),
              targetLoadKg: z.number().nullable(),
            }),
          ),
        }),
      ),
      /** Posición de la plantilla que toca en la próxima sesión. */
      nextPosition: z.number().int(),
    })
    .nullable(),
  upcoming: z.array(
    z.object({
      id: z.uuid(),
      startsAt: z.iso.datetime(),
      endsAt: z.iso.datetime(),
      status: sessionStatusSchema,
      trainer: sessionPersonSchema,
    }),
  ),
});
export type ClientOverview = z.infer<typeof clientOverviewSchema>;
