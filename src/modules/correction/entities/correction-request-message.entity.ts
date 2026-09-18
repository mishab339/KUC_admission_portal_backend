import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CorrectionRequest } from './correction-request.entity';
import {
  CorrectionMessageSenderType,
  CorrectionRequestStatus,
} from '../enums/correction-request.enum';
import { CorrectionRequestAttachments } from './correction-request-file.entity';

@Entity('correction_request_messages')
@Index('IDX_correction_request_message_request', ['correctionRequestId'])
export class CorrectionRequestMessage {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'correction_request_id' })
  correctionRequestId!: string;

  // @ManyToOne(() => CorrectionRequest, (req) => req.items, {
  //   onDelete: 'CASCADE',
  // })
  // @JoinColumn({ name: 'correction_request_id' })
  // correctionRequest!: CorrectionRequest;

  @Column({ type: 'enum', enum: CorrectionMessageSenderType })
  senderType!: CorrectionMessageSenderType;

  /** userId of the student or admin who posted this message */
  @Column({ type: 'uuid' })
  senderId!: string;

  // // The field targeted for correction (e.g., 'dob', 'percentage_12th', 'caste_category')
  // @Column({ type: 'varchar', length: 100 })
  // fieldName!: string;

  @Column({ type: 'text' })
  body!: string;

  // // Snapshot of data prior to change
  // @Column({ type: 'text', nullable: true })
  // oldValue!: string | null;

  // // Value requested by student / updated by staff
  // @Column({ type: 'text', nullable: true })
  // requestedValue!: string | null;

  @Column({ type: 'enum', enum: CorrectionRequestStatus, nullable: true })
  previousStatus!: CorrectionRequestStatus | null;

  @Column({ type: 'enum', enum: CorrectionRequestStatus, nullable: true })
  newStatus!: CorrectionRequestStatus | null;

  // // Status per field if granular approval is needed
  // @Column({ type: 'boolean', default: false })
  // isApplied!: boolean;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt!: Date;

  
  @ManyToOne(() => CorrectionRequest, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'correction_request_id' })
  correctionRequest!: CorrectionRequest;

  @OneToMany(
    () => CorrectionRequestAttachments,
    (attachment) => attachment.message,
  )
  attachments!: CorrectionRequestAttachments[];
}
