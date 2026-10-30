import { Module } from '@nestjs/common';
import { AllotmentService } from './services/allotment.service';
import { AllotmentController } from './controllers/allotment.controller';
import { AllotmentRoundController } from '@/modules/allotment/controllers/allotment-round.controller';
import { AllotmentRoundService } from '@/modules/allotment/services/allotment-round.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AllotmentRound])],
  controllers: [AllotmentController, AllotmentRoundController],
  providers: [AllotmentService, AllotmentRoundService],
  exports: [AllotmentService, AllotmentRoundService],
})
export class AllotmentModule {}
