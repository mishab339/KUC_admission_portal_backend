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
import { CorrectionRequestMessage } from '@/modules/correction/entities/correction-request-message.entity';
import {
  CorrectionRequestCategory,
  CorrectionRequestStatus,
} from '@/modules/correction/enums/correction-request.enum';
import { Application } from '@/modules/applications/entities/application.entity';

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
  
  @Column({
    type: 'enum',
    enum: CorrectionRequestCategory,
    default: CorrectionRequestCategory.OTHER,
  })
  category!: CorrectionRequestCategory;

  @Column({ type: 'varchar', length: 255 })
  subject!: string;

  @Column({
    type: 'enum',
    enum: CorrectionRequestStatus,
    default: CorrectionRequestStatus.SUBMITTED,
  })
  @Index()
  status!: CorrectionRequestStatus;

  @Column({ type: 'datetime' })
  lastActivityAt!: Date;

  @Column({ type: 'uuid', nullable: true })
  assignedAdminId!: string | null;


  @Column({ type: 'timestamp', nullable: true })
  reviewedAt!: Date | null;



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
