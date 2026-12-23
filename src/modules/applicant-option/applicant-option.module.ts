import { ApplicationOptionsController } from './controllers/application-options.controller';
import { Inject, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantOptionService } from '@/modules/applicant-option/services/applicant-option.service';
import { ApplicantOptionController } from '@/modules/applicant-option/controllers/applicant-option.controller';
import { Course } from '@/modules/courses/entities/course.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { ApplicationModule } from '@/modules/applications/application.module';
import { ApplicantModule } from '@/modules/applicant/applicant.module';
import RuleModule from '@/modules/rules/rule.module';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { EvaluationService } from '@/modules/applicant-option/services/evaluation.service';
import { BullModule } from '@nestjs/bullmq';
import {
  INDEX_COMPUTATION_MODE,
  INDEX_COMPUTATION_QUEUE,
} from '@/modules/indexMarks/constants/index-mark.constant';
import { ConfigService } from '@nestjs/config';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { ApplicantIndexService } from '@/modules/applicant-option/services/applicant-index.service';
import { IndexComputationProcessor } from '@/modules/applicant-option/processors/index-computation.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Course,
      CollegeCourse,
      ApplicantOption,
      Application,
      ApplicantIndex,
    ]),

    BullModule.registerQueue({
      name: INDEX_COMPUTATION_QUEUE,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    }),
    ApplicationModule,
    ApplicantModule,
    RuleModule, // provides ContextEnricherService
  ],
  controllers: [ApplicantOptionController, ApplicationOptionsController],
  providers: [
    ApplicantOptionService,
    EvaluationService,
    ApplicantIndexService,
    IndexComputationProcessor,
    {
      provide: INDEX_COMPUTATION_MODE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get<string>('INDEX_COMPUTATION_MODE', 'queued'),
    },
  ],
  exports: [ApplicantOptionService],
})
export class ApplicantOptionModule {}
