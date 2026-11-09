// src/modules/academic/entities/applicant-subject-mark.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import { ApplicantAcademic } from '@/modules/academics/entities/applicant-academic.entity';
import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';
import { Subject } from '@/modules/academics/entities/plusTwo/academic-subject.entity';
// import { ApplicantAcademicSummary } from '@/modules/academics/entities/applicant-academic-summary.entity';
// import { BoardsStreamSubjectMapping } from '@/modules/academics/entities/boards-stream-subject-mapping.entity';

@Entity('applicant_subject_marks')
export class ApplicantSubjectMark {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'academic_summary_id', type: 'uuid' })
  academicSummaryId!: string;

  @Column({ name: 'section_subject_id', type: 'int' })
  sectionSubjectId!: number;

  @Column({
    name: 'max_marks',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: { to: (v: number) => v, from: (v: string) => parseFloat(v) },
  })
  maxMarks!: number;

  @Column({
    name: 'obtained_marks',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: { to: (v: number) => v, from: (v: string) => parseFloat(v) },
  })
  obtainedMarks!: number;
  // -- Relations --
  @ManyToOne(() => ApplicantAcademic, (academic) => academic.subjectMarks, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'academic_summary_id' })
  academic!: ApplicantAcademic;

  @ManyToOne(() => SectionSubject, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'section_subject_id' })
  sectionSubject!: SectionSubject;
}
