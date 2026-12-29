import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { PrepareVacancyDto } from '@/modules/seat-matrix/dto/prepare-vacancy.dto';
import { SeatVacancyService } from '@/modules/seat-matrix/services/seat-vacancy.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

@ApiTags('Seat Vacancy')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Unauthorized - Invalid or missing authentication token',
})
@ApiForbiddenResponse({
  description: 'Forbidden - Requires ADMIN role',
})
@Controller('seat-vacancies')
@Roles(UserRole.ADMIN)
export class SeatVacancyController {
  constructor(private readonly seatVacancyService: SeatVacancyService) {}

  @ApiOperation({
    summary: 'Prepare seat vacancies for an allotment round',
    description:
      'Initializes or regenerates the seat vacancy matrix for a given allotment round prior to executing seat allotment, preserving reserved seats.',
  })
  @ApiParam({
    name: 'roundId',
    type: 'string',
    format: 'uuid',
    description: 'Unique identifier (UUID) of the allotment round',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiBody({
    type: PrepareVacancyDto,
    required: false,
    description: 'Academic year and optional draft regeneration settings',
  })
  @ApiCreatedResponse({
    description: 'Seat vacancies successfully prepared for the allotment round',
  })
  @ApiBadRequestResponse({
    description: 'Invalid roundId UUID format or invalid request body',
  })
  @ApiNotFoundResponse({
    description: 'Allotment round or underlying seat matrix not found',
  })
  @ApiConflictResponse({
    description:
      'Vacancies already prepared for this round (pass forceRegenerate: true to overwrite)',
  })
  @Post('/rounds/:roundId/prepare')
  prepareForRound(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: PrepareVacancyDto,
  ) {
    return this.seatVacancyService.prepareVacanciesForRound(
      roundId,
      userId,
      dto.academicYear,
      {
        forceRegenerate: dto.forceRegenerate,
        applyDeReservation: dto.applyDeReservation,
      },
    );
  }
}
