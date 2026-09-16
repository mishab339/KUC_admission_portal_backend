//

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { CorrectionRequestMessage } from './correction-request-message.entity';

@Entity('correction_request_attachments')
export class CorrectionRequestAttachments {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  correctionRequestMessageId!: string;

  @Column({ type: 'varchar', length: 255 })
  originalFileName!: string;
  /** UUID-based stored filename on disk — never trust/use the original filename for storage paths */
  @Column({ type: 'varchar', length: 255 })
  storedFileName!: string;

  /** Date-partitioned relative path, matching your existing document-upload convention */
  @Column({ type: 'varchar', length: 500 })
  filePath!: string;

  @Column({ type: 'varchar', length: 100 })
  mimeType!: string;

  @Column({ type: 'int' })
  fileSizeBytes!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => CorrectionRequestMessage, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'correctionRequestMessageId' })
  message!: CorrectionRequestMessage;
}
