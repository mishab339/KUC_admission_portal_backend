import { Module } from '@nestjs/common';
import { AllotmentService } from './services/allotment.service';
import { AllotmentController } from './controllers/allotment.controller';
import { AllotmentRoundController } from '@/modules/allotment/controllers/allotment-round.controller';
import { AllotmentRoundService } from '@/modules/allotment/services/allotment-round.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';
import { RoundVacancyController } from '@/modules/allotment/controllers/round-vacancy.controller';
import { RoundVacancyService } from '@/modules/allotment/services/round-vacancy.service';

@Module({
  imports: [TypeOrmModule.forFeature([AllotmentRound])],
  controllers: [
    AllotmentController,
    AllotmentRoundController,
    RoundVacancyController,
  ],
  providers: [AllotmentService, AllotmentRoundService, RoundVacancyService],
  exports: [AllotmentService, AllotmentRoundService, RoundVacancyService],
})
export class AllotmentModule {}
