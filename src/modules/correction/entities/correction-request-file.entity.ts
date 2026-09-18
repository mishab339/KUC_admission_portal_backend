// //

// import {
//   Column,
//   CreateDateColumn,
//   Entity,
//   JoinColumn,
//   ManyToOne,
//   PrimaryGeneratedColumn,
// } from 'typeorm';
// import { CorrectionRequestMessage } from './correction-request-message.entity';

// @Entity('correction_request_attachments')
// export class CorrectionRequestAttachments {
//   @PrimaryGeneratedColumn('uuid')
//   id!: string;

//   @Column({ type: 'uuid' })
//   correctionRequestMessageId!: string;

//   @Column({ type: 'varchar', length: 255 })
//   originalFileName!: string;
//   /** UUID-based stored filename on disk — never trust/use the original filename for storage paths */
//   @Column({ type: 'varchar', length: 255 })
//   storedFileName!: string;

//   /** Date-partitioned relative path, matching your existing document-upload convention */
//   @Column({ type: 'varchar', length: 500 })
//   filePath!: string;

//   @Column({ type: 'varchar', length: 100 })
//   mimeType!: string;

//   @Column({ type: 'int' })
//   fileSizeBytes!: number;

//   @CreateDateColumn()
//   createdAt!: Date;

//   @ManyToOne(() => CorrectionRequestMessage, { onDelete: 'CASCADE' })
//   @JoinColumn({ name: 'correctionRequestMessageId' })
//   message!: CorrectionRequestMessage;
// }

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
import { CorrectionRequestMessage } from './correction-request-message.entity';
// Import your File/Upload entity here (adjust import path accordingly)
import { MediaFile } from '../../files/entities/file.entity';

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

  // Many-to-One relationship with CorrectionRequestMessage
  @ManyToOne(() => CorrectionRequestMessage, (msg) => msg.attachments, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'message_id' })
  message!: CorrectionRequestMessage;

  // Many-to-One relationship with central File entity
  @OneToOne(() => MediaFile, { cascade: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'file_id' })
  file!: MediaFile;
}
