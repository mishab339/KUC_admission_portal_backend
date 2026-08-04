import { Module } from '@nestjs/common';
import { AcademicController } from './controllers/academics.controller';
import { AcademicService } from './services/academic.service';
import { AcademicLookupController } from './controllers/academic-lookup.controller';
import { AcademicLookupService } from './services/academic-lookup.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantAcademic } from './entities/applicant-academic.entity';
import { ApplicantSubjectMark } from './entities/applicant-subject-mark.entity';
import { EducationBoard } from './entities/plusTwo/education-board.entity';
import { BoardStream } from './entities/plusTwo/board-stream.entity';
import { BoardStreamSection } from './entities/plusTwo/board-stream-section.entity';
import { AcademicStream } from './entities/plusTwo/academic-stream.entity';
import { SectionSubject } from './entities/plusTwo/section-subject.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ApplicantAcademic,
      ApplicantSubjectMark,
      EducationBoard,
      AcademicStream,
      BoardStream,
      BoardStreamSection,
      SectionSubject
    ]),
  ],
  controllers: [AcademicController, AcademicLookupController],
  providers: [AcademicService, AcademicLookupService],
  exports: [AcademicService, AcademicLookupService],
})
export class AcademicModule {}
