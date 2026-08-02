// src/modules/academic/entities/applicant-subject-mark.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

import { ApplicantAcademic } from './applicant-academic.entity';
import { BoardsStreamSectionSubject } from './plustwo/board-stream-section-subject.entity';
// import { ApplicantAcademicSummary } from './applicant-academic-summary.entity';
// import { BoardsStreamSubjectMapping } from './boards-stream-subject-mapping.entity';

@Entity('applicant_subject_marks')
export class ApplicantSubjectMark {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: number;

  @Column({ name: 'academic_summary_id', type: 'bigint' })
  academicSummaryId!: number;

  @Column({ name: 'board_stream_subject_mapping_id', type: 'int' })
  boardStreamSectionSubjectId!: number;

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

  @Column({ type: 'varchar', length: 5, nullable: true })
  grade!: string;

  @Column({
    name: 'grace_mark',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0.0,
    transformer: { to: (v: number) => v, from: (v: string) => parseFloat(v) },
  })
  graceMark!: number;

  // -- Relations --
  @ManyToOne(() => ApplicantAcademic, (academic) => academic.subjectMarks, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'academic_summary_id' })
  academic!: ApplicantAcademic;

  @ManyToOne(() => BoardsStreamSectionSubject, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'board_stream_subject_id' })
  boardStreamSubjectMapping!: BoardsStreamSectionSubject;
}
