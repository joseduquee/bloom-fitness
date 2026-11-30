import { Injectable, NotFoundException } from '@nestjs/common';
import {
  liveExerciseStatus,
  progressMetrics,
  Role,
  routineDayLabel,
  type ClientHistory,
  type ClientOverview,
  type ExerciseProgress,
  type ProgressExercises,
  type SessionPerson,
} from '@bloom/shared';
import type { AuthUser } from '../auth/auth-user';
import { ExercisesService } from '../exercises/exercises.service';
import { PrismaService } from '../prisma/prisma.service';
import { RoutinesService } from '../routines/routines.service';
import { TemplatesService } from '../templates/templates.service';
import { UsersService } from '../users/users.service';
import { LiveSessionService } from './live-session.service';

const HISTORY_LIMIT = 50;
const UPCOMING_LIMIT = 10;

/** Solo cuentan las sesiones terminadas a las que el cliente asistió. */
const doneBy = (clientId: string, centerId: string) =>
  ({
    clientId,
    attendance: 'PRESENT',
    session: { centerId, status: 'FINISHED' },
  }) as const;

/** Histórico y área del cliente (spec 005, HU-005-3 y HU-005-4). */
@Injectable()
export class HistoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly exercises: ExercisesService,
    private readonly routines: RoutinesService,
    private readonly templates: TemplatesService,
    private readonly live: LiveSessionService,
  ) {}

  /** AC-005-10: sesiones realizadas, de la más reciente a la más antigua, con sus series. */
  async history(actor: AuthUser, clientId: string): Promise<ClientHistory> {
    const client = await this.assertCanRead(actor, clientId);
    const attendances = await this.prisma.sessionAttendee.findMany({
      where: doneBy(clientId, actor.centerId),
      orderBy: { session: { startsAt: 'desc' } },
      take: HISTORY_LIMIT,
      include: {
        session: { select: { id: true, startsAt: true, trainerId: true } },
        exercises: {
          orderBy: { position: 'asc' },
          include: { logs: { orderBy: { setNumber: 'asc' } } },
        },
      },
    });
    const [people, exercises] = await Promise.all([
      this.users.people(
        actor.centerId,
        attendances.map((a) => a.session.trainerId),
      ),
      this.exercises.summaries(
        actor.centerId,
        attendances.flatMap((a) => a.exercises.map((e) => e.exerciseId)),
      ),
    ]);
    return {
      client,
      items: attendances.map((attendance) => ({
        sessionId: attendance.session.id,
        startsAt: attendance.session.startsAt.toISOString(),
        trainer: people.get(attendance.session.trainerId) as SessionPerson,
        templateName: attendance.templateName,
        routineDay:
          attendance.routinePosition === null ? null : routineDayLabel(attendance.routinePosition),
        exercises: attendance.exercises.map((exercise) => ({
          position: exercise.position,
          exercise: {
            id: exercise.exerciseId,
            name: exercises.get(exercise.exerciseId)?.name ?? 'Ejercicio',
          },
          sets: exercise.sets,
          reps: exercise.reps,
          targetLoadKg: exercise.targetLoadKg?.toNumber() ?? null,
          status: liveExerciseStatus(exercise.sets, exercise.logs.length, !!exercise.skippedAt),
          logs: exercise.logs.map((log) => ({
            setNumber: log.setNumber,
            weightKg: log.weightKg.toNumber(),
            reps: log.reps,
            rpe: log.rpe,
          })),
        })),
      })),
    };
  }

  /** Ejercicios con series registradas, el más reciente primero. */
  async progressExercises(actor: AuthUser, clientId: string): Promise<ProgressExercises> {
    await this.assertCanRead(actor, clientId);
    const rows = await this.prisma.sessionExercise.findMany({
      where: { attendee: doneBy(clientId, actor.centerId), logs: { some: {} } },
      select: {
        exerciseId: true,
        attendee: { select: { session: { select: { id: true, startsAt: true } } } },
      },
    });
    const byExercise = new Map<string, { sessions: Set<string>; lastDate: Date }>();
    for (const row of rows) {
      const { id, startsAt } = row.attendee.session;
      const entry = byExercise.get(row.exerciseId) ?? { sessions: new Set(), lastDate: startsAt };
      entry.sessions.add(id);
      if (startsAt > entry.lastDate) entry.lastDate = startsAt;
      byExercise.set(row.exerciseId, entry);
    }
    const names = await this.exercises.summaries(actor.centerId, [...byExercise.keys()]);
    return {
      items: [...byExercise.entries()]
        .map(([id, entry]) => ({
          id,
          name: names.get(id)?.name ?? 'Ejercicio',
          sessions: entry.sessions.size,
          lastDate: entry.lastDate.toISOString(),
        }))
        .sort((a, b) => b.lastDate.localeCompare(a.lastDate)),
    };
  }

  /** AC-005-11: carga máxima y volumen del ejercicio en cada sesión, en orden cronológico. */
  async progress(actor: AuthUser, clientId: string, exerciseId: string): Promise<ExerciseProgress> {
    await this.assertCanRead(actor, clientId);
    const exercise = (await this.exercises.summaries(actor.centerId, [exerciseId])).get(exerciseId);
    if (!exercise) throw new NotFoundException('Ejercicio no encontrado.');
    const rows = await this.prisma.sessionExercise.findMany({
      where: { exerciseId, attendee: doneBy(clientId, actor.centerId), logs: { some: {} } },
      include: {
        logs: true,
        attendee: { select: { session: { select: { id: true, startsAt: true } } } },
      },
      orderBy: { attendee: { session: { startsAt: 'asc' } } },
    });
    return {
      exercise: { id: exercise.id, name: exercise.name },
      points: rows.map((row) => ({
        sessionId: row.attendee.session.id,
        date: row.attendee.session.startsAt.toISOString(),
        ...progressMetrics(
          row.logs.map((log) => ({ weightKg: log.weightKg.toNumber(), reps: log.reps })),
        ),
      })),
    };
  }

  /** AC-005-13 y AC-005-14: rutina activa con la plantilla que toca y próximas sesiones. */
  async overview(actor: AuthUser): Promise<ClientOverview> {
    const routine = await this.routines.activeForClient(actor.centerId, actor.id);
    let routineView: ClientOverview['routine'] = null;
    if (routine) {
      const copies = await Promise.all(
        [...new Set(routine.templates.map((t) => t.id))].map((id) =>
          this.templates.forCopy(actor.centerId, id),
        ),
      );
      const names = await this.exercises.summaries(
        actor.centerId,
        copies.flatMap((copy) => copy.items.map((item) => item.exerciseId)),
      );
      const byId = new Map(copies.map((copy) => [copy.id, copy]));
      routineView = {
        id: routine.id,
        name: routine.name,
        nextPosition: await this.live.nextPosition(actor.id, routine),
        templates: routine.templates.map((template) => ({
          position: template.position,
          id: template.id,
          name: template.name,
          exercises: (byId.get(template.id)?.items ?? []).map((item) => ({
            name: names.get(item.exerciseId)?.name ?? 'Ejercicio',
            sets: item.sets,
            reps: item.reps,
            targetLoadKg: item.targetLoadKg?.toNumber() ?? null,
          })),
        })),
      };
    }

    const upcoming = await this.prisma.sessionAttendee.findMany({
      where: {
        clientId: actor.id,
        session: {
          centerId: actor.centerId,
          status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
          endsAt: { gte: new Date() },
        },
      },
      orderBy: { session: { startsAt: 'asc' } },
      take: UPCOMING_LIMIT,
      select: {
        session: {
          select: { id: true, startsAt: true, endsAt: true, status: true, trainerId: true },
        },
      },
    });
    const trainers = await this.users.people(
      actor.centerId,
      upcoming.map((u) => u.session.trainerId),
    );
    return {
      routine: routineView,
      upcoming: upcoming.map(({ session }) => ({
        id: session.id,
        startsAt: session.startsAt.toISOString(),
        endsAt: session.endsAt.toISOString(),
        status: session.status,
        trainer: trainers.get(session.trainerId) as SessionPerson,
      })),
    };
  }

  /**
   * AC-005-12: un cliente solo ve lo suyo; para cualquier otro id la respuesta es 404, como si no
   * existiera. El personal ve a los clientes de su centro.
   */
  private async assertCanRead(actor: AuthUser, clientId: string): Promise<SessionPerson> {
    if (actor.role === Role.CLIENT && actor.id !== clientId) {
      throw new NotFoundException('Cliente no encontrado.');
    }
    const person = (await this.users.people(actor.centerId, [clientId])).get(clientId);
    if (!person) throw new NotFoundException('Cliente no encontrado.');
    if (actor.role !== Role.CLIENT) await this.users.getClient(actor, clientId);
    return person;
  }
}
