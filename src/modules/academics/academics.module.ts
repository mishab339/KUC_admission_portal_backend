import { Module, forwardRef } from '@nestjs/common';
import { AcademicController } from './controllers/academics.controller';
import { AcademicService } from './services/academic.service';
import { AcademicLookupController } from './controllers/academic-lookup.controller';
import { AcademicLookupService } from './services/academic-lookup.service';
import { AcademicAdminController } from './controllers/academic-admin.controller';
import { AcademicAdminService } from './services/academic-admin.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantAcademic } from './entities/applicant-academic.entity';
import { ApplicantSubjectMark } from './entities/applicant-subject-mark.entity';
import { EducationBoard } from './entities/plusTwo/education-board.entity';
import { BoardStream } from './entities/plusTwo/board-stream.entity';
import { BoardSection } from './entities/plusTwo/board-section.entity';
import { AcademicStream } from './entities/plusTwo/academic-stream.entity';
import { SectionSubject } from './entities/plusTwo/section-subject.entity';
import { Section } from './entities/plusTwo/section.entity';
import { Subject } from './entities/plusTwo/academic-subject.entity';
import { ApplicationModule } from '../applications/application.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ApplicantAcademic,
      ApplicantSubjectMark,
      EducationBoard,
      AcademicStream,
      BoardStream,
      BoardSection,
      SectionSubject,
      Section,
      Subject,
    ]),
    forwardRef(() => ApplicationModule),
  ],
  controllers: [AcademicController, AcademicLookupController, AcademicAdminController],
  providers: [AcademicService, AcademicLookupService, AcademicAdminService],
  exports: [AcademicService, AcademicLookupService, AcademicAdminService],
})
export class AcademicModule {}
