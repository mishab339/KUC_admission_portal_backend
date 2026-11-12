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
import { CorrectionRequest } from '@/modules/correction/entities/correction-request.entity';
import {
  CorrectionMessageSenderType,
  CorrectionRequestStatus,
} from '@/modules/correction/enums/correction-request.enum';
import { CorrectionRequestAttachments } from '@/modules/correction/entities/correction-request-file.entity';

@Entity('correction_request_messages')
@Index('IDX_correction_request_message_request', ['correctionRequestId'])
export class CorrectionRequestMessage {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'correction_request_id' })
  correctionRequestId!: string;

  @Column({ type: 'enum', enum: CorrectionMessageSenderType })
  senderType!: CorrectionMessageSenderType;

  @Column({ type: 'uuid' })
  senderId!: string;

  @Column({ type: 'text' })
  body!: string;

  @Column({ type: 'enum', enum: CorrectionRequestStatus, nullable: true })
  previousStatus!: CorrectionRequestStatus | null;

  @Column({ type: 'enum', enum: CorrectionRequestStatus, nullable: true })
  newStatus!: CorrectionRequestStatus | null;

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
