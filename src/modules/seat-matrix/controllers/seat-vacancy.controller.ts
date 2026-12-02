import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { PrepareVacancyDto } from '@/modules/seat-matrix/dto/prepare-vacancy.dto';
import { SeatVacancyService } from '@/modules/seat-matrix/services/seat-vacancy.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';

@Controller('seat-vacancies')
@Roles(UserRole.ADMIN)
export class SeatVacancyController {
  constructor(private readonly seatVacancyService: SeatVacancyService) {}

  /**
   * Prepare / initialize vacancies for an allotment round before executing allotment.
   */
  @Post('rounds/:roundId/prepare')
  prepareForRound(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: PrepareVacancyDto,
  ) {
    return this.seatVacancyService.prepareVacanciesForRound(roundId, userId, {
      forceRegenerate: dto.forceRegenerate,
      applyDeReservation: dto.applyDeReservation,
    });
  }
}