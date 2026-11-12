import { RoundVacancyService } from '@/modules/allotment/services/round-vacancy.service';
import { Controller, Get, Param, Post, Query } from '@nestjs/common';

@Controller('allotment-rounds')
export class RoundVacancyController {
  constructor(private readonly vacancyService: RoundVacancyService) {}

  /**
   * Trigger initial vacancy calculation for Round 1 from the immutable Seat Matrix
   */
  // @Post(':roundId/initialize-vacancies')
  // initializeRound1(@Param('roundId') roundId: string) {
  //   return this.vacancyService.initializeRoundOneVacancies(roundId);
  // }

  /**
   * Rollover vacancies to Round 2, 3, or Supplementary with optional de-reservation
   */
  // @Post(':prevRoundId/rollover-to/:nextRoundId')
  // rollover(
  //   @Param('prevRoundId') prevRoundId: string,
  //   @Param('nextRoundId') nextRoundId: string,
  //   @Query('deReserve') deReserve?: boolean,
  // ) {
  //   return this.vacancyService.prepareNextRoundVacancies(
  //     prevRoundId,
  //     nextRoundId,
  //     Boolean(deReserve),
  //   );
  // }
}