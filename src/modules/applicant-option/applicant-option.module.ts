import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantOptionService } from './services/applicant-option.service';
import { ApplicantOptionController } from './controllers/applicant-option.controller';
import { Course } from '../courses/entities/course.entity';
import { CollegeCourse } from '../colleges/entities/college-course.entity';
import { ApplicationModule } from '../applications/application.module';
import { ApplicantModule } from '../applicant/applicant.module';
import RuleModule from '../rules/rule.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Course, CollegeCourse]),
    ApplicationModule,
    ApplicantModule,
    RuleModule,        // provides ContextEnricherService
  ],
  controllers: [ApplicantOptionController],
  providers: [ApplicantOptionService],
  exports: [ApplicantOptionService],
})
export class ApplicantOptionModule {}
