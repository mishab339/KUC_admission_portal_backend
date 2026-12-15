import { Application } from '@/modules/applications/entities/application.entity';
import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import { MediaFile } from '@/modules/files/entities/file.entity';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum DefectMemoStatus {
  OPEN = 'OPEN',
  RECTIFIED_SUBMITTED = 'RECTIFIED_SUBMITTED',
  VERIFIED_CLEARED = 'VERIFIED_CLEARED',
  EXPIRED = 'EXPIRED',
  ESCALATED_REJECTED = 'ESCALATED_REJECTED',
}

export enum DefectCategory {
  MISSING = 'MISSING',
  ILLEGIBLE = 'ILLEGIBLE',
  EXPIRED = 'EXPIRED',
  MISMATCH = 'MISMATCH',
  INVALID_FORMAT = 'INVALID_FORMAT',
}

export enum DefectItemStatus {
  PENDING = 'PENDING',
  RESUBMITTED = 'RESUBMITTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('defect_memos')
@Index(['applicationId', 'status'])
export class DefectMemo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'memo_number', type: 'varchar', length: 64, unique: true })
  memoNumber!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @Column({ name: 'allotment_id', type: 'uuid', nullable: true })
  allotmentId!: string | null;

  @ManyToOne(() => Allotment, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'allotment_id' })
  allotment!: Allotment | null;

  @Column({ name: 'issued_by_user_id', type: 'uuid' })
  issuedByUserId!: string;

  @Column({
    type: 'enum',
    enum: DefectMemoStatus,
    default: DefectMemoStatus.OPEN,
  })
  status!: DefectMemoStatus;

  @Column({ name: 'due_date', type: 'timestamp' })
  dueDate!: Date;

  @Column({ name: 'overall_remarks', type: 'text', nullable: true })
  overallRemarks!: string | null;

  @Column({ name: 'snapshot_data', type: 'json' })
  snapshotData!: Record<string, unknown>;

  @Column({ name: 'document_hash', type: 'varchar', length: 64 })
  documentHash!: string;

  @Column({ name: 'file_id', type: 'uuid', nullable: true })
  fileId!: string | null;

  @ManyToOne(() => MediaFile, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'file_id' })
  file!: MediaFile | null;

  @OneToMany(() => DefectMemoItem, (item) => item.defectMemo, {
    cascade: true,
  })
  items!: DefectMemoItem[];

  @Column({ name: 'issued_at', type: 'timestamp' })
  issuedAt!: Date;

  @Column({ name: 'cleared_at', type: 'timestamp', nullable: true })
  clearedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}

@Entity('defect_memo_items')
@Index(['defectMemoId'])
export class DefectMemoItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'defect_memo_id', type: 'uuid' })
  defectMemoId!: string;

  @ManyToOne(() => DefectMemo, (memo) => memo.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'defect_memo_id' })
  defectMemo!: DefectMemo;

  @Column({ name: 'document_type', type: 'enum', enum: DocumentType })
  documentType!: DocumentType;

  @Column({ name: 'defect_category', type: 'enum', enum: DefectCategory })
  defectCategory!: DefectCategory;

  @Column({ name: 'staff_note', type: 'text' })
  staffNote!: string;

  @Column({
    name: 'item_status',
    type: 'enum',
    enum: DefectItemStatus,
    default: DefectItemStatus.PENDING,
  })
  itemStatus!: DefectItemStatus;

  @Column({ name: 'resolution_file_id', type: 'uuid', nullable: true })
  resolutionFileId!: string | null;

  @ManyToOne(() => MediaFile, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'resolution_file_id' })
  resolutionFile!: MediaFile | null;

  @Column({ name: 'applicant_note', type: 'text', nullable: true })
  applicantNote!: string | null;

  @Column({ name: 'review_note', type: 'text', nullable: true })
  reviewNote!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
