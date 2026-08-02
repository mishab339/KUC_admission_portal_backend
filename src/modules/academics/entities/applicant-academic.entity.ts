// src/modules/academic/entities/applicant-academic-summary.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';

import { ApplicantSubjectMark } from './applicant-subject-mark.entity';
import { Application } from '../../applications/entities/application.entity';
import { BoardStream } from './plustwo/board-stream.entity';

export enum AcademicLevel {
  SECONDARY = '10TH',
  HIGHER_SECONDARY = '12TH',
}

export enum ExamType {
  REGULAR = 'regular',
  SAY = 'say',
  IMPROVEMENT = 'improvement',
}

export enum MarkGradeType {
  MARK = 'MARK',
  GRADE = 'GRADE',
}

@Entity('applicant_academic')
export class ApplicantAcademic {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: number;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ name: 'level_type', type: 'enum', enum: AcademicLevel })
  levelType!: AcademicLevel;

  @Column({ name: 'type_of_examination', type: 'enum', enum: ExamType })
  typeOfExamination!: ExamType;

  @Column({ name: 'register_number', type: 'varchar', length: 50 })
  registerNumber!: string;

  @Column({ name: 'passing_month_year', type: 'varchar', length: 20 })
  passingMonthYear!: string;

  @Column({ name: 'board_stream_id', type: 'int' })
  boardStreamId!: number;

  @Column({
    name: 'total_max_marks',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: { to: (v: number) => v, from: (v: string) => parseFloat(v) },
  })
  totalMaxMarks!: number;

  @Column({
    name: 'total_obtained_marks',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: { to: (v: number) => v, from: (v: string) => parseFloat(v) },
  })
  totalObtainedMarks!: number;

  @Column({ name: 'number_of_appearance', type: 'int', default: 1 })
  numberOfAppearance!: number;

  @Column({ name: 'mark_or_grade', type: 'enum', enum: MarkGradeType })
  markOrGrade!: MarkGradeType;

  @Column({ name: 'is_arabic', type: 'boolean', default: false })
  isArabic!: boolean;

  @Column({
    name: 'percentage',
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: { to: (v: number) => v, from: (v: string) => parseFloat(v) },
  })
  percentage!: number;

  // -- Relations --
  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @ManyToOne(() => BoardStream, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'board_stream_id' })
  boardStreamMapping!: BoardStream;

  @OneToMany(() => ApplicantSubjectMark, (mark) => mark.academic, {
    cascade: true,
  })
  subjectMarks!: ApplicantSubjectMark[];
}
