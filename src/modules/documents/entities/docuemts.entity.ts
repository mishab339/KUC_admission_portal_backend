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

import { MediaFile } from '@/modules/files/entities/file.entity';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { Application } from '@/modules/applications/entities/application.entity';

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

  @Column({
    name: 'document_type',
    type: 'enum',
    enum: DocumentType,
  })
  documentType!: DocumentType;

  @Column({ name: 'media_file_id', type: 'uuid' })
  mediaFileId!: string;

  @Column({
    type: 'enum',
    enum: DocumentVerificationStatus,
    default: DocumentVerificationStatus.PENDING,
  })
  status!: DocumentVerificationStatus;

  @Column({
    name: 'rejection_reason',
    nullable: true,
    type: 'varchar',
    length: '255',
  })
  rejectionReason?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @OneToOne(() => MediaFile, { cascade: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'media_file_id' })
  mediaFile!: MediaFile;
}
