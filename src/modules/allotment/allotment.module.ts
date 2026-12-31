import { CollegeAllotmentController } from './controllers/college-allotment.controller';
import { CollegeAllotmentService } from './services/college-allotment.service';
import { SectionAllotmentController } from './controllers/section-allotment.controller';
import { Module } from '@nestjs/common';
import { AllotmentController } from './controllers/allotment.controller';
import { AllotmentRoundController } from '@/modules/allotment/controllers/allotment-round.controller';
import { AllotmentRoundService } from '@/modules/allotment/services/allotment-round.service';
import { TypeOrmModule } from '@nestjs/typeorm';
// import {
//   AllotmentCourseSummary,
//   AllotmentEvent,
//   AllotmentResult,
//   AllotmentRoundSeat,
// } from '@/modules/allotment/entities/allotment.claude.entity';
import { BullModule } from '@nestjs/bullmq';
// import {
//   ALLOTMENT_QUEUE,
//   AllotmentRunService,
// } from '@/modules/allotment/services/allotment.claude.service';
// import { AllotmentInputLoader } from '@/modules/allotment/services/allotment-input-loader.claude.service';
// import {
//   ADMISSION_FEE_VERIFIER,
//   AllotmentResponseService,
// } from '@/modules/allotment/services/allotment-response.claude.service';
// import { AllotmentProcessor } from '@/modules/allotment/queues/allotment.processor';
// import { AllotmentQueueModule } from '@/modules/allotment/queues/allotment-queue.module';
import { AllotmentService } from '@/modules/allotment/services/allotment.gemini.service';
import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';
import { AllotmentQueueModule } from '@/modules/allotment/queues/allotment-queue.module';
import { AllotmentEngineService } from '@/modules/allotment/services/allotment-engine.gemini.service';
import { Allotment } from './entities/allotment.gemini.entity';
import { SeatMatrixModule } from '../seat-matrix/seat-matrix.module';
import { RankListModule } from '../rank-lists/rank-list.module';
import { AllotmentClaudeService } from '@/modules/allotment/services/allotemnt.claude.service';
import { AllotmentClaudeEngineService } from '@/modules/allotment/services/allotment-engine.claude.service';

import { SpotAdmissionController } from './controllers/spot-admission.controller';
import { SpotAdmissionService } from './services/spot-admission.service';

import { SpotAttendance } from './entities/spot-attendance.entity';
@Module({
  imports: [
    TypeOrmModule.forFeature([SpotAttendance,
      AllotmentRound,
      Allotment,
      // AllotmentRound,
      // AllotmentRoundSeat,
      // AllotmentResult,
      // AllotmentCourseSummary,
      // AllotmentEvent,
    ]),
    SeatMatrixModule,
    RankListModule,
    AllotmentQueueModule,
  ],
  controllers: [CollegeAllotmentController, SectionAllotmentController, SpotAdmissionController, AllotmentController, AllotmentRoundController],
  providers: [
    CollegeAllotmentService,
    SpotAdmissionService,
    // AllotmentInputLoader,
    // AllotmentRunService,
    // AllotmentResponseService,
    // AllotmentProcessor,
    AllotmentService,
    AllotmentRoundService,
    AllotmentEngineService,
    AllotmentClaudeService,
    AllotmentClaudeEngineService,
    // ADAPT: bind to your payment module's implementation of AdmissionFeeVerifier.
    // {
    //   provide: ADMISSION_FEE_VERIFIER,
    //   useValue: { isFeePaid: async () => false },
    // },
  ],
  exports: [AllotmentRoundService, AllotmentClaudeService],
})
export class AllotmentModule {}
