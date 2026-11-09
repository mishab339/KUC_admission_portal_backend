

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Index,
  OneToOne,
} from 'typeorm';
import { CorrectionRequestMessage } from '@/modules/correction/entities/correction-request-message.entity';
// Import your File/Upload entity here (adjust import path accordingly)
import { MediaFile } from '@/modules/files/entities/file.entity';

@Entity('correction_request_attachments')
@Index('IDX_correction_attachment_message', ['messageId'])
@Index('IDX_correction_attachment_file', ['fileId'])
export class CorrectionRequestAttachments {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'message_id', type: 'uuid' })
  messageId!: string;

  @Column({ name: 'file_id', type: 'uuid' })
  fileId!: string;

  @CreateDateColumn()
  createdAt!: Date;
  @ManyToOne(() => CorrectionRequestMessage, (msg) => msg.attachments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'message_id' })
  message!: CorrectionRequestMessage;

  @OneToOne(() => MediaFile, { cascade: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'file_id' })
  file!: MediaFile;
}
