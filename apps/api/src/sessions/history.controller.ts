import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  clientHistorySchema,
  clientOverviewSchema,
  exerciseProgressSchema,
  progressExercisesSchema,
  Role,
  type ClientHistory,
  type ClientOverview,
  type ExerciseProgress,
  type ProgressExercises,
} from '@bloom/shared';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { openApiSchema } from '../common/openapi';
import { HistoryService } from './history.service';

const uuid = new ParseUUIDPipe({ version: '4' });

/** Histórico del cliente y su área personal (spec 005, HU-005-3 y HU-005-4). */
@ApiTags('histórico')
@ApiBearerAuth()
@Controller()
export class HistoryController {
  constructor(private readonly history: HistoryService) {}

  @Get('clients/:clientId/history')
  @Roles(Role.ADMIN, Role.TRAINER, Role.CLIENT)
  @ApiOkResponse({ schema: openApiSchema(clientHistorySchema) })
  @ApiNotFoundResponse({ description: 'Un cliente solo puede ver su propio histórico.' })
  list(
    @CurrentUser() actor: AuthUser,
    @Param('clientId', uuid) clientId: string,
  ): Promise<ClientHistory> {
    return this.history.history(actor, clientId);
  }

  @Get('clients/:clientId/progress')
  @Roles(Role.ADMIN, Role.TRAINER, Role.CLIENT)
  @ApiOkResponse({ schema: openApiSchema(progressExercisesSchema) })
  exercises(
    @CurrentUser() actor: AuthUser,
    @Param('clientId', uuid) clientId: string,
  ): Promise<ProgressExercises> {
    return this.history.progressExercises(actor, clientId);
  }

  @Get('clients/:clientId/progress/:exerciseId')
  @Roles(Role.ADMIN, Role.TRAINER, Role.CLIENT)
  @ApiOkResponse({ schema: openApiSchema(exerciseProgressSchema) })
  progress(
    @CurrentUser() actor: AuthUser,
    @Param('clientId', uuid) clientId: string,
    @Param('exerciseId', uuid) exerciseId: string,
  ): Promise<ExerciseProgress> {
    return this.history.progress(actor, clientId, exerciseId);
  }

  @Get('me/overview')
  @Roles(Role.CLIENT)
  @ApiOkResponse({ schema: openApiSchema(clientOverviewSchema) })
  overview(@CurrentUser() actor: AuthUser): Promise<ClientOverview> {
    return this.history.overview(actor);
  }
}
