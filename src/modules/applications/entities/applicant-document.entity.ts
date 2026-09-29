import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';
import { Application } from '@/modules/applications/entities/application.entity';
import { MediaFile } from '@/modules/files/entities/file.entity';
import { DocumentType } from '@/modules/files/enums/file-category.enum';

export enum DocumentVerificationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

@Entity('applicant_documents')
@Unique(['applicationId', 'documentType']) // Ensures 1 Photo / 1 Signature per Application
export class ApplicantDocument {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @Column({
    name: 'document_type',
    type: 'enum',
    enum: DocumentType,
  })
  documentType!: DocumentType;

  @Column({ name: 'media_file_id', type: 'uuid' })
  mediaFileId!: string;

  @OneToOne(() => MediaFile, { cascade: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'media_file_id' })
  mediaFile!: MediaFile;

  @Column({
    type: 'enum',
    enum: DocumentVerificationStatus,
    default: DocumentVerificationStatus.PENDING,
  })
  status!: DocumentVerificationStatus;

  @Column({ name: 'rejection_reason', nullable: true, type: 'varchar', length: '255' })
  rejectionReason?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}