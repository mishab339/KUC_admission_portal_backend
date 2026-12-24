import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum OfficialDocumentType {
  COURSE_CONDUCT_CERTIFICATE = 'COURSE_CONDUCT_CERTIFICATE',
  ALLOTMENT_MEMO = 'ALLOTMENT_MEMO',
  DEFECT_MEMO = 'DEFECT_MEMO',
  TRANSFER_CERTIFICATE = 'TRANSFER_CERTIFICATE',
}

export enum DocumentAuditAction {
  ISSUED = 'ISSUED',
  DOWNLOADED = 'DOWNLOADED',
  RECTIFIED = 'RECTIFIED',
  CLEARED = 'CLEARED',
  ESCALATED = 'ESCALATED',
  SUPERSEDED = 'SUPERSEDED',
  REVOKED = 'REVOKED',
  DUPLICATE_ISSUED = 'DUPLICATE_ISSUED',
  VERIFIED = 'VERIFIED',
}

@Entity('official_document_audits')
@Index(['documentType', 'documentId'])
@Index(['serialNumber'])
export class OfficialDocumentAudit {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'document_type', type: 'enum', enum: OfficialDocumentType })
  documentType!: OfficialDocumentType;

  @Column({ name: 'document_id', type: 'uuid' })
  documentId!: string;

  @Column({ name: 'serial_number', type: 'varchar', length: 80 })
  serialNumber!: string;

  @Column({ type: 'enum', enum: DocumentAuditAction })
  action!: DocumentAuditAction;

  @Column({ name: 'actor_id', type: 'varchar', length: 64, nullable: true })
  actorId!: string | null;

  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
