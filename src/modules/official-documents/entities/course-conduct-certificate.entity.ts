import {
  Column,
  Entity,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
} from 'typeorm';
import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import { MediaFile } from '@/modules/files/entities/file.entity';

export enum ConductCertificateStatus {
  REQUESTED = 'REQUESTED',
  ISSUED = 'ISSUED',
  REVOKED = 'REVOKED',
}

@Entity('course_conduct_certificates')
@Index(['allotmentId', 'status'])
export class CourseConductCertificate {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'allotment_id', type: 'uuid' }) allotmentId!: string;
  @ManyToOne(() => Allotment, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'allotment_id' })
  allotment!: Allotment;
  @Column({
    type: 'varchar',
    length: 20,
    default: ConductCertificateStatus.REQUESTED,
  })
  status!: ConductCertificateStatus;
  @Column({
    name: 'certificate_number',
    type: 'varchar',
    length: 80,
    nullable: true,
    unique: true,
  })
  certificateNumber!: string | null;
  @Column({ name: 'issued_at', type: 'datetime', nullable: true })
  issuedAt!: Date | null;
  @Column({ name: 'issued_by', type: 'uuid', nullable: true }) issuedBy!:
    string | null;
  @Column({ name: 'snapshot_data', type: 'json', nullable: true })
  snapshotData!: Record<string, unknown> | null;
  @Column({
    name: 'document_hash',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  documentHash!: string | null;
  @Column({ name: 'file_id', type: 'uuid', nullable: true }) fileId!:
    string | null;
  @ManyToOne(() => MediaFile, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'file_id' })
  file!: MediaFile | null;
  @Column({
    name: 'revoked_reason',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  revokedReason!: string | null;
  @CreateDateColumn({ name: 'created_at' }) createdAt!: Date;
}
