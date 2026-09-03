import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { CorrectionRequest } from './correction-request.entity';

@Entity('correction_request_files')
export class CorrectionRequestFile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'correction_request_id' })
  correctionRequestId!: string;

  @ManyToOne(() => CorrectionRequest, (req) => req.proofFiles, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'correction_request_id' })
  correctionRequest!: CorrectionRequest;

  @Column({ type: 'varchar', length: 255 })
  originalName!: string; // e.g., "10th_marksheet_corrected.pdf"

  @Column({ type: 'varchar', length: 500 })
  fileUrl!: string; // S3 URL / File storage key

  @Column({ type: 'varchar', length: 100 })
  mimeType!: string; // e.g., "application/pdf"

  @Column({ type: 'integer' })
  fileSizeInBytes!: number;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt!: Date;
}
