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
import { CorrectionRequestMessage } from './correction-request-message.entity';
import {
  CorrectionRequestCategory,
  CorrectionRequestStatus,
} from '../enums/correction-request.enum';
import { Application } from '../../applications/entities/application.entity';

// export enum CorrectionRequestStatus {
//   PENDING = 'PENDING',
//   IN_REVIEW = 'IN_REVIEW',
//   APPROVED = 'APPROVED',
//   REJECTED = 'REJECTED',
//   NEEDS_CLARIFICATION = 'NEEDS_CLARIFICATION',
//   CANCELLED = 'CANCELLED',
// }

// export enum CategoryType {
//   PERSONAL_DETAILS = 'PERSONAL_DETAILS',
//   ACADEMIC_MARKS = 'ACADEMIC_MARKS',
//   RESERVATION_CATEGORY = 'RESERVATION_CATEGORY',
//   DOCUMENT_UPDATE = 'DOCUMENT_UPDATE',
//   OTHER = 'OTHER',
// }

@Entity('correction_requests')
export class CorrectionRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // Human-readable reference number (e.g., "CR-2026-00492")
  @Column({ unique: true })
  ticketNumber!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  @Index()
  applicationId!: string;

  // @Column({ name: 'applicant_id' })
  // @Index()
  // applicantId!: number;

  // Optional: Categorize the type of correction requested
  @Column({
    type: 'enum',
    enum: CorrectionRequestCategory,
    default: CorrectionRequestCategory.OTHER,
  })
  category!: CorrectionRequestCategory;

  @Column({ type: 'varchar', length: 255 })
  subject!: string;

  // @Column({ type: 'text' })
  // message!: string;

  // Lifecycle status
  @Column({
    type: 'enum',
    enum: CorrectionRequestStatus,
    default: CorrectionRequestStatus.SUBMITTED,
  })
  @Index()
  status!: CorrectionRequestStatus;

  /** Denormalized for cheap sorting ("recently active" inbox view) without a subquery over messages */
  @Column({ type: 'datetime' })
  lastActivityAt!: Date;

  /** Optional — which admin is currently handling this ticket, for workload distribution/filtering */
  @Column({ type: 'uuid', nullable: true })
  assignedAdminId!: string | null;

  // // Admin / Staff Response
  // @Column({ type: 'varchar', nullable: true })
  // adminRemark!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  reviewedAt!: Date | null;

  // Assigned Staff / Verifier details
  // @Column({ type: 'int', name: 'reviewed_by_user_id', nullable: true })
  // reviewedByUserId!: number | null;

  // @Column({ type: 'varchar', length: 100, nullable: true })
  // reviewedByRole!: string | null; // e.g., 'SECTION_OFFICER', 'SUPER_ADMIN'

  // // Relationships
  // @OneToMany(() => CorrectionRequestAttachments, (file) => file.correctionRequest, {
  //   cascade: true,
  // })
  // proofFiles!: CorrectionRequestFile[];

  @CreateDateColumn({ type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt!: Date;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @OneToMany(() => CorrectionRequestMessage, (item) => item.correctionRequest, {
    cascade: true,
  })
  messages!: CorrectionRequestMessage[];
}
