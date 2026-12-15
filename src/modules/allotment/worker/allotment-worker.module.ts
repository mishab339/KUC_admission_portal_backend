import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';
import { AllotmentRoundService } from '@/modules/allotment/services/allotment-round.service';
import { AllotmentQueueModule } from '@/modules/allotment/queues/allotment-queue.module';
import { AllotmentProcessor } from '@/modules/allotment/worker/allotment.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([AllotmentRound]),
    AllotmentQueueModule,
  ],
  providers: [AllotmentRoundService, AllotmentProcessor],
})
export class AllotmentWorkerModule {}