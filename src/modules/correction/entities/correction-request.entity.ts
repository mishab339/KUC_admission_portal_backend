import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { CorrectionRequestFile } from './correction-request-file.entity';
import { CorrectionRequestItem } from './correction-request-item.entity';

export enum CorrectionRequestStatus {
  PENDING = 'PENDING',
  IN_REVIEW = 'IN_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  NEEDS_CLARIFICATION = 'NEEDS_CLARIFICATION',
  CANCELLED = 'CANCELLED',
}

export enum CategoryType {
  PERSONAL_DETAILS = 'PERSONAL_DETAILS',
  ACADEMIC_MARKS = 'ACADEMIC_MARKS',
  RESERVATION_CATEGORY = 'RESERVATION_CATEGORY',
  DOCUMENT_UPDATE = 'DOCUMENT_UPDATE',
  OTHER = 'OTHER',
}

@Entity('correction_requests')
export class CorrectionRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Human-readable reference number (e.g., "CR-2026-00492")
  @Column({ unique: true })
  ticketNumber!: string;

  @Column({ name: 'application_id' })
  @Index()
  applicationId!: number;

  @Column({ name: 'applicant_id' })
  @Index()
  applicantId!: number;

  // Optional: Categorize the type of correction requested
  @Column({ type: 'enum', enum: CategoryType, default: CategoryType.OTHER })
  category!: CategoryType;

  // Student inputs
  @Column({ type: 'varchar', length: 255 })
  title!: string;

  @Column({ type: 'text' })
  message!: string;

  // Lifecycle status
  @Column({
    type: 'enum',
    enum: CorrectionRequestStatus,
    default: CorrectionRequestStatus.PENDING,
  })
  @Index()
  status!: CorrectionRequestStatus;

  // Admin / Staff Response
  @Column({ type: 'varchar', nullable: true })
  adminRemark!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  reviewedAt!: Date | null;

  // Assigned Staff / Verifier details
  @Column({ type: 'int', name: 'reviewed_by_user_id', nullable: true })
  reviewedByUserId!: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  reviewedByRole!: string | null; // e.g., 'SECTION_OFFICER', 'SUPER_ADMIN'

  // Relationships
  @OneToMany(() => CorrectionRequestFile, (file) => file.correctionRequest, {
    cascade: true,
  })
  proofFiles!: CorrectionRequestFile[];

  @OneToMany(() => CorrectionRequestItem, (item) => item.correctionRequest, {
    cascade: true,
  })
  items!: CorrectionRequestItem[];

  @CreateDateColumn({ type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt!: Date;
}
