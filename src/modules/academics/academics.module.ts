import { Module, forwardRef } from '@nestjs/common';
import { AcademicController } from '@/modules/academics/controllers/academics.controller';
import { AcademicService } from '@/modules/academics/services/academic.service';
import { AcademicLookupController } from '@/modules/academics/controllers/academic-lookup.controller';
import { AcademicLookupService } from '@/modules/academics/services/academic-lookup.service';
import { AcademicAdminController } from '@/modules/academics/controllers/academic-admin.controller';
import { AcademicAdminService } from '@/modules/academics/services/academic-admin.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantAcademic } from '@/modules/academics/entities/applicant-academic.entity';
import { ApplicantSubjectMark } from '@/modules/academics/entities/applicant-subject-mark.entity';
import { EducationBoard } from '@/modules/academics/entities/plusTwo/education-board.entity';
import { BoardStream } from '@/modules/academics/entities/plusTwo/board-stream.entity';
import { BoardSection } from '@/modules/academics/entities/plusTwo/board-section.entity';
import { AcademicStream } from '@/modules/academics/entities/plusTwo/academic-stream.entity';
import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';
import { Section } from '@/modules/academics/entities/plusTwo/section.entity';
import { Subject } from '@/modules/academics/entities/plusTwo/academic-subject.entity';
import { ApplicationModule } from '@/modules/applications/application.module';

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
