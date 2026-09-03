import { Inject, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantOptionService } from './services/applicant-option.service';
import { ApplicantOptionController } from './controllers/applicant-option.controller';
import { Course } from '../courses/entities/course.entity';
import { CollegeCourse } from '../colleges/entities/college-course.entity';
import { ApplicationModule } from '../applications/application.module';
import { ApplicantModule } from '../applicant/applicant.module';
import RuleModule from '../rules/rule.module';
import { ApplicantOption } from './entities/applicant-option.entity';
import { Application } from '../applications/entities/application.entity';
import { EvaluationService } from './services/evaluation.service';
import { BullModule } from '@nestjs/bullmq';
import {
  INDEX_COMPUTATION_MODE,
  INDEX_COMPUTATION_QUEUE,
} from '../indexMarks/constants/index-mark.constant';
import { ConfigService } from '@nestjs/config';
import { ApplicantIndex } from '../indexMarks/entities/indexMark.entity';
import { ApplicantIndexService } from './services/applicant-index.service';
import { IndexComputationProcessor } from './processors/index-computation.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Course,
      CollegeCourse,
      ApplicantOption,
      Application,
      ApplicantIndex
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
  controllers: [ApplicantOptionController],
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
