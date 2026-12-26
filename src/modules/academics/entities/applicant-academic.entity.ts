// src/modules/academic/entities/applicant-academic-summary.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';

import { ApplicantSubjectMark } from '@/modules/academics/entities/applicant-subject-mark.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { EducationBoard } from '@/modules/academics/entities/plusTwo/education-board.entity';
import { AcademicStream } from '@/modules/academics/entities/plusTwo/academic-stream.entity';

export enum AcademicLevel {
  SECONDARY = '10TH',
  HIGHER_SECONDARY = '12TH',
}

export enum ExamType {
  REGULAR = 'regular',
  PART_TIME = 'part-time',
  OPEN_SCHOOL = 'open-school',
}

export enum MarkGradeType {
  MARK = 'MARK',
  GRADE = 'GRADE',
}

@Entity('applicant_academic')
export class ApplicantAcademic {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ name: 'level_type', type: 'enum', enum: AcademicLevel })
  levelType!: AcademicLevel;

  @Column({ name: 'type_of_examination', type: 'enum', enum: ExamType })
  typeOfExamination!: ExamType;

  @Column({ name: 'is_say_examination', default: false })
  isSayExamination!: boolean;

  @Column({ name: 'register_number', type: 'varchar', length: 50 })
  registerNumber!: string;

  @Column({ name: 'passing_month_year', type: 'varchar', length: 20 })
  passingMonthYear!: string;

  @Column({ name: 'education_board_id', type: 'int' })
  boardId!: number;

  @Column({ name: 'academic_stream_id', type: 'int', nullable: true })
  streamId!: number | null;

  @Column({
    name: 'total_max_marks',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  totalMaxMark!: number;

  @Column({
    name: 'total_obtained_marks',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  totalObtainedMark!: number;

  @Column({
    name: 'english_mark',
    type: 'decimal',
    precision: 13,
    scale: 10,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  normalizedEnglishMark!: number | null;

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
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value === null ? null : Number(value)),
    },
  })
  percentage!: number;

  // -- Relations --
  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @ManyToOne(() => EducationBoard, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'education_board_id' })
  educationBoard!: EducationBoard;

  @ManyToOne(() => AcademicStream, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'academic_stream_id' })
  academicStream!: AcademicStream | null;

  @OneToMany(
    () => ApplicantSubjectMark,
    (subjectMark) => subjectMark.academic,
    {
      cascade: true,
    },
  )
  subjectMarks!: ApplicantSubjectMark[];
}
