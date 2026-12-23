import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { Application } from '@/modules/applications/entities/application.entity'; // ADJUST PATH
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity'; // ADJUST PATH
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';
import { IndexCalculationResult } from '@/modules/rules/interfaces/indexMark.interface';
import { IndexMarkBreakdown } from '@/modules/indexMarks/interfaces/index-mark.interface';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';

/**
 * NOTE ON GRAIN: this is keyed by (applicationId, collegeCourseId), NOT
 * (applicationId, courseId). Clause 7.2 of the prospectus awards district/
 * taluk/Wayanad-ST weightage that depends on which COLLEGE the course is
 * offered at, so the same course's total index can legitimately differ
 * college to college. Do not collapse this to course-level.
 *
 * dob and englishMark deliberately do NOT live here — they're fixed
 * candidate attributes (not course-dependent) and belong on the
 * Application/candidate profile, joined in at ranklist time instead of
 * being duplicated across up to 20 rows per student.
 */
@Entity('applicant_indices')
// @Index('IDX_applicant_index_college_course_status', [
//   'applicantOptionId',
//   'status',
// ])
export class ApplicantIndex {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  @Index('UQ_applicant_index_option', { unique: true })
  applicantOptionId!: string;

  @Column({ type: 'varchar', length: 36, nullable: true })
  computationRequestId!: string | null;

  @Column({
    type: 'enum',
    enum: IndexComputationStatus,
    default: IndexComputationStatus.PENDING,
  })
  status!: IndexComputationStatus;

  @Column({ type: 'decimal', precision: 16, scale: 10, nullable: true })
  totalIndex!: string | null;

  /** Marks in the subject the course requires (e.g. Mathematics marks for a B.Sc. Maths seat) */
  @Column({ type: 'decimal', precision: 16, scale: 10, nullable: true })
  subjectMark!: string | null;

  @Column({ type: 'decimal', precision: 16, scale: 10, nullable: true })
  englishMa!: string | null;

  @Column({ type: 'json', nullable: true })
  breakdown!: IndexMarkBreakdown | null;

  @Column({ default: false })
  isEligible!: boolean;

  @Column({ type: 'varchar', length: 500, nullable: true })
  ineligibilityReason!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  ruleSetVersion!: string | null;

  @Column({ type: 'text', nullable: true })
  errorMessage!: string | null;

  @Column({ type: 'int', default: 0 })
  attempts!: number;

  @Column({ type: 'datetime', nullable: true })
  computedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @OneToOne(() => ApplicantOption, (option) => option.applicantIndex, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'applicant_option_id' })
  applicantOption!: ApplicantOption;
}
