import { Module } from '@nestjs/common';
import { ApplicantOptionService } from './services/applicant-option.service';
import { ApplicantOptionController } from './controllers/applicant-option.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from '../courses/entities/course.entity';
import { CollegeCourse } from '../colleges/entities/college-course.entity';

@Module({
  imports:[TypeOrmModule.forFeature([Course,CollegeCourse])],
  controllers: [ApplicantOptionController],
  providers: [ApplicantOptionService],
})
export class ApplicantOptionModule {}
