import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import { MediaFile } from '@/modules/files/entities/file.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum AllotmentMemoStatus {
  ACTIVE = 'ACTIVE',
  SUPERSEDED = 'SUPERSEDED',
  VOID = 'VOID',
}

@Entity('allotment_memos')
@Index(['applicationId'])
@Index(['collegeId'])
export class AllotmentMemo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'memo_number', type: 'varchar', length: 64, unique: true })
  memoNumber!: string;

  @Column({ name: 'allotment_id', type: 'uuid', unique: true })
  allotmentId!: string;

  @OneToOne(() => Allotment, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'allotment_id' })
  allotment!: Allotment;

  @Column({ name: 'round_id', type: 'uuid' })
  roundId!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ name: 'college_id', type: 'uuid' })
  collegeId!: string;

  @Column({
    type: 'enum',
    enum: AllotmentMemoStatus,
    default: AllotmentMemoStatus.ACTIVE,
  })
  status!: AllotmentMemoStatus;

  @Column({ name: 'snapshot_data', type: 'json' })
  snapshotData!: Record<string, unknown>;

  @Column({ name: 'document_hash', type: 'varchar', length: 64 })
  documentHash!: string;

  @Column({ name: 'file_id', type: 'uuid', nullable: true })
  fileId!: string | null;

  @ManyToOne(() => MediaFile, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'file_id' })
  file!: MediaFile | null;

  @Column({ name: 'issued_at', type: 'timestamp' })
  issuedAt!: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
