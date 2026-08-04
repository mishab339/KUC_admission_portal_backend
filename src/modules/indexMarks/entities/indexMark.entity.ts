// applicant-index-mark.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { CollegeCourse } from '../../colleges/entities/college-course.entity';

@Entity('applicant_index_marks')
@Unique(['applicationId', 'collegeCourseId']) // Guarantees 1 calculation per course per application
@Index(['collegeCourseId', 'isEligible', 'finalIndexMark']) // Optimized for merit list sorting & allocation
export class ApplicantIndexMark {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ type: 'varchar', length: 36, nullable: false })
  @Index()
  applicationId!: string;

  @Column({ type: 'uuid', nullable: false })
  collegeCourseId!: string; // Matches CollegeCourse primary key type (UUID)

  @ManyToOne(() => CollegeCourse, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collegeCourseId' })
  collegeCourse!: CollegeCourse;

  // Mark Components
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  relevantSubjectMarks!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  maxRelevantMarks!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  totalMarksObtained!: number;

  @Column({ type: 'decimal', precision: 10, scale: 4 })
  normalizedScore!: number;

  // Bonuses
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  bonusNccNss!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  bonusSports!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  bonusExService!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0.0 })
  totalBonus!: number;

  // Penalties
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  penaltyGapYear!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  penaltyAttempts!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0.0 })
  totalPenalty!: number;

  // Final Score
  @Column({ type: 'decimal', precision: 10, scale: 4 })
  finalIndexMark!: number;

  // Eligibility Status
  @Column({ type: 'varchar', length: 50, nullable: true })
  calculationFormulaId!: string | null;

  @Column({ type: 'boolean', default: true })
  isEligible!: boolean;

  @Column({ type: 'text', nullable: true })
  ineligibilityReason!: string | null;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt!: Date;
}