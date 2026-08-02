import { Module } from '@nestjs/common';
import { AcademicController } from './controllers/academics.controller';
import { AcademicService } from './services/academic.service';
import { AcademicLookupController } from './controllers/academic-lookup.controller';
import { AcademicLookupService } from './services/academic-lookup.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantAcademic } from './entities/applicant-academic.entity';
import { ApplicantSubjectMark } from './entities/applicant-subject-mark.entity';
import { EducationBoard } from './entities/plustwo/education-board.entity';
import { BoardStream } from './entities/plustwo/board-stream.entity';
import { BoardStreamSection } from './entities/plustwo/board-stream-section.entity';
import { AcademicStream } from './entities/plustwo/academic-stream.entity';
import { BoardsStreamSectionSubject } from './entities/plustwo/board-stream-section-subject.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ApplicantAcademic,
      ApplicantSubjectMark,
      EducationBoard,
      AcademicStream,
      BoardStream,
      BoardStreamSection,
      BoardsStreamSectionSubject
    ]),
  ],
  controllers: [AcademicController, AcademicLookupController],
  providers: [AcademicService, AcademicLookupService],
  exports: [AcademicService, AcademicLookupService],
})
export class AcademicModule {}
