import type { INestApplication } from '@nestjs/common';
import {
  clientHistorySchema,
  clientOverviewSchema,
  exerciseProgressSchema,
  progressExercisesSchema,
} from '@bloom/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PrismaService } from '../src/prisma/prisma.service';
import { createCenter, createTestApp, createUser, login, resetDatabase } from './utils';

describe('Histórico y área del cliente (spec 005, integración)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ana: string;
  let bea: string;
  let squat: string;
  let tpl: { a: string; b: string };
  let tokens: { coach: string; ana: string; bea: string; outsider: string };
  let day = 0;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(async () => {
    day = 0;
    await resetDatabase(prisma);
    const centerId = (await createCenter(prisma)).id;
    await createUser(prisma, centerId, { email: 'coach@bloom.test', role: 'TRAINER' });
    ana = (await createUser(prisma, centerId, { email: 'ana@bloom.test', role: 'CLIENT' })).id;
    bea = (await createUser(prisma, centerId, { email: 'bea@bloom.test', role: 'CLIENT' })).id;
    const other = await createCenter(prisma, 'Otro centro');
    await createUser(prisma, other.id, { email: 'fuera@bloom.test', role: 'TRAINER' });
    tokens = {
      coach: (await login(app, 'coach@bloom.test')).accessToken,
      ana: (await login(app, 'ana@bloom.test')).accessToken,
      bea: (await login(app, 'bea@bloom.test')).accessToken,
      outsider: (await login(app, 'fuera@bloom.test')).accessToken,
    };

    const exercise = async (name: string) =>
      (
        await prisma.exercise.create({
          data: {
            centerId,
            name,
            primaryMuscle: 'QUADRICEPS',
            equipment: 'BARBELL',
            difficulty: 'BEGINNER',
          },
        })
      ).id;
    squat = await exercise('Sentadilla');
    const row = await exercise('Remo');
    const template = async (name: string, exerciseId: string) =>
      (
        await prisma.workoutTemplate.create({
          data: {
            centerId,
            name,
            items: {
              create: [
                { exerciseId, position: 0, sets: 3, reps: '8', targetLoadKg: 60, restSeconds: 90 },
              ],
            },
          },
        })
      ).id;
    tpl = { a: await template('Día A', squat), b: await template('Día B', row) };
    await prisma.routine.create({
      data: {
        centerId,
        clientId: ana,
        name: 'Fuerza',
        startsOn: new Date('2026-12-01T00:00:00Z'),
        isActive: true,
        templates: {
          create: [
            { templateId: tpl.a, position: 0 },
            { templateId: tpl.b, position: 1 },
          ],
        },
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  /** Sesión terminada en la que Ana hace la sentadilla con las series indicadas. */
  const doneSession = async (sets: { weightKg: number; reps: number }[], clients = [ana]) => {
    day += 1;
    const start = new Date(Date.UTC(2026, 11, day, 9));
    const created = await http()
      .post('/sessions')
      .set(as(tokens.coach))
      .send({
        startsAt: start.toISOString(),
        endsAt: new Date(start.getTime() + 3_600_000).toISOString(),
        clientIds: clients,
      })
      .expect(201);
    const id = (created.body as { id: string }).id;
    await http()
      .post(`/sessions/${id}/start`)
      .set(as(tokens.coach))
      .send({ assignments: clients.map((clientId) => ({ clientId, templateId: tpl.a })) })
      .expect(200);
    for (const [index, set] of sets.entries()) {
      await http()
        .put(`/sessions/${id}/attendees/${ana}/exercises/0/sets/${index + 1}`)
        .set(as(tokens.coach))
        .send(set)
        .expect(200);
    }
    await http().post(`/sessions/${id}/finish`).set(as(tokens.coach)).expect(200);
    return id;
  };

  it('AC-005-10: el entrenador y el propio cliente ven las sesiones realizadas con sus series', async () => {
    const first = await doneSession([{ weightKg: 60, reps: 8 }]);
    const second = await doneSession([
      { weightKg: 62.5, reps: 8 },
      { weightKg: 62.5, reps: 7 },
    ]);

    for (const token of [tokens.coach, tokens.ana]) {
      const res = await http().get(`/clients/${ana}/history`).set(as(token)).expect(200);
      const history = clientHistorySchema.parse(res.body);
      expect(history.items.map((item) => item.sessionId)).toEqual([second, first]);
      expect(history.items[0]).toMatchObject({
        templateName: 'Día A',
        routineDay: 'A',
        exercises: [
          {
            exercise: { name: 'Sentadilla' },
            status: 'PENDING',
            logs: [
              { setNumber: 1, weightKg: 62.5, reps: 8, rpe: null },
              { setNumber: 2, weightKg: 62.5, reps: 7, rpe: null },
            ],
          },
        ],
      });
    }
  });

  it('AC-005-10: no incluye sesiones sin terminar ni aquellas en las que estuvo ausente', async () => {
    await doneSession([{ weightKg: 60, reps: 8 }]);
    const created = await http()
      .post('/sessions')
      .set(as(tokens.coach))
      .send({ startsAt: '2027-01-10T09:00:00Z', endsAt: '2027-01-10T10:00:00Z', clientIds: [ana] })
      .expect(201);
    await http()
      .post(`/sessions/${(created.body as { id: string }).id}/start`)
      .set(as(tokens.coach))
      .send({})
      .expect(200);

    const history = clientHistorySchema.parse(
      (await http().get(`/clients/${ana}/history`).set(as(tokens.ana)).expect(200)).body,
    );
    expect(history.items).toHaveLength(1);
  });

  it('AC-005-11: evolución de la carga máxima y del volumen por sesión', async () => {
    await doneSession([
      { weightKg: 60, reps: 10 },
      { weightKg: 60, reps: 8 },
    ]);
    await doneSession([
      { weightKg: 62.5, reps: 8 },
      { weightKg: 65, reps: 6 },
    ]);

    const exercises = progressExercisesSchema.parse(
      (await http().get(`/clients/${ana}/progress`).set(as(tokens.ana)).expect(200)).body,
    );
    expect(exercises.items).toEqual([
      { id: squat, name: 'Sentadilla', sessions: 2, lastDate: expect.any(String) },
    ]);

    const progress = exerciseProgressSchema.parse(
      (await http().get(`/clients/${ana}/progress/${squat}`).set(as(tokens.coach)).expect(200))
        .body,
    );
    expect(
      progress.points.map(({ maxLoadKg, volumeKg, sets, reps }) => ({
        maxLoadKg,
        volumeKg,
        sets,
        reps,
      })),
    ).toEqual([
      { maxLoadKg: 60, volumeKg: 1080, sets: 2, reps: 18 },
      { maxLoadKg: 65, volumeKg: 890, sets: 2, reps: 14 },
    ]);
    expect(Date.parse(progress.points[0]?.date ?? '')).toBeLessThan(
      Date.parse(progress.points[1]?.date ?? ''),
    );
  });

  it('AC-005-12: un cliente solo puede ver su propio histórico (404 para el resto)', async () => {
    await doneSession([{ weightKg: 60, reps: 8 }]);
    for (const path of [
      `/clients/${ana}/history`,
      `/clients/${ana}/progress`,
      `/clients/${ana}/progress/${squat}`,
    ]) {
      await http().get(path).set(as(tokens.bea)).expect(404);
      await http().get(path).set(as(tokens.outsider)).expect(404);
    }
    await http().get(`/clients/${bea}/history`).set(as(tokens.bea)).expect(200);
  });

  it('AC-005-13: el cliente ve su rutina activa y la próxima plantilla prevista', async () => {
    let overview = clientOverviewSchema.parse(
      (await http().get('/me/overview').set(as(tokens.ana)).expect(200)).body,
    );
    expect(overview.routine).toMatchObject({
      name: 'Fuerza',
      nextPosition: 0,
      templates: [
        {
          position: 0,
          name: 'Día A',
          exercises: [{ name: 'Sentadilla', sets: 3, reps: '8', targetLoadKg: 60 }],
        },
        { position: 1, name: 'Día B', exercises: [{ name: 'Remo' }] },
      ],
    });

    await doneSession([{ weightKg: 60, reps: 8 }]);
    overview = clientOverviewSchema.parse(
      (await http().get('/me/overview').set(as(tokens.ana)).expect(200)).body,
    );
    expect(overview.routine?.nextPosition).toBe(1);

    const withoutRoutine = clientOverviewSchema.parse(
      (await http().get('/me/overview').set(as(tokens.bea)).expect(200)).body,
    );
    expect(withoutRoutine.routine).toBeNull();
  });

  it('AC-005-14: el cliente ve sus próximas sesiones, no las pasadas ni las canceladas', async () => {
    const future = (start: string, end: string, clients = [ana]) =>
      http()
        .post('/sessions')
        .set(as(tokens.coach))
        .send({ startsAt: start, endsAt: end, clientIds: clients })
        .expect(201);
    const later = await future('2099-01-02T09:00:00Z', '2099-01-02T10:00:00Z');
    const sooner = await future('2099-01-01T09:00:00Z', '2099-01-01T10:00:00Z');
    const cancelled = await future('2099-01-03T09:00:00Z', '2099-01-03T10:00:00Z');
    await http()
      .post(`/sessions/${(cancelled.body as { id: string }).id}/cancel`)
      .set(as(tokens.coach))
      .expect(200);
    await future('2099-01-01T09:00:00Z', '2099-01-01T10:00:00Z', [bea]);
    await doneSession([{ weightKg: 60, reps: 8 }]);

    const overview = clientOverviewSchema.parse(
      (await http().get('/me/overview').set(as(tokens.ana)).expect(200)).body,
    );
    expect(overview.upcoming.map((s) => s.id)).toEqual([
      (sooner.body as { id: string }).id,
      (later.body as { id: string }).id,
    ]);
    expect(overview.upcoming[0]?.trainer.firstName).toBe('Nombre');
  });

  it('el área personal es solo para clientes (403)', async () => {
    await http().get('/me/overview').set(as(tokens.coach)).expect(403);
  });
});
