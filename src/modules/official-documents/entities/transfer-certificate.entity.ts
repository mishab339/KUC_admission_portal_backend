import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { Course } from '@/modules/courses/entities/course.entity';
import { MediaFile } from '@/modules/files/entities/file.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum TcStatus {
  REQUESTED = 'REQUESTED',
  CLEARANCE_PENDING = 'CLEARANCE_PENDING',
  APPROVED = 'APPROVED',
  ISSUED = 'ISSUED',
  REVOKED = 'REVOKED',
}

export enum TcReason {
  HIGHER_STUDY = 'HIGHER_STUDY',
  TRANSFER = 'TRANSFER',
  WITHDRAWAL = 'WITHDRAWAL',
  COURSE_COMPLETED = 'COURSE_COMPLETED',
}

@Entity('transfer_certificates')
@Index(['applicationId', 'status'])
@Index(['collegeId', 'status'])
export class TransferCertificate {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Sequential TC number assigned at issuance (null while REQUESTED/PENDING) */
  @Column({ name: 'tc_number', type: 'varchar', length: 64, unique: true, nullable: true })
  tcNumber!: string | null;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @Column({ name: 'allotment_id', type: 'uuid' })
  allotmentId!: string;

  @ManyToOne(() => Allotment, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'allotment_id' })
  allotment!: Allotment;

  @Column({ name: 'college_id', type: 'uuid' })
  collegeId!: string;

  @ManyToOne(() => College, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'college_id' })
  college!: College;

  @Column({ name: 'course_id', type: 'uuid' })
  courseId!: string;

  @ManyToOne(() => Course, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'course_id' })
  course!: Course;

  @Column({ type: 'enum', enum: TcStatus, default: TcStatus.REQUESTED })
  status!: TcStatus;

  @Column({ type: 'enum', enum: TcReason })
  reason!: TcReason;

  @Column({ name: 'reason_details', type: 'text', nullable: true })
  reasonDetails!: string | null;

  @Column({ name: 'date_of_admission', type: 'date' })
  dateOfAdmission!: string;

  @Column({ name: 'date_of_leaving', type: 'date', nullable: true })
  dateOfLeaving!: string | null;

  // Historical TCs only. New assessments belong to the CC.
  @Column({name:'conduct_and_character',type:'varchar',length:100,nullable:true,select:false})
  legacyConduct!:string|null;

  @Column({ name: 'dues_cleared', type: 'boolean', default: false })
  duesCleared!: boolean;

  @Column({ name: 'is_duplicate', type: 'boolean', default: false })
  isDuplicate!: boolean;

  @Column({ name: 'parent_tc_id', type: 'uuid', nullable: true })
  parentTcId!: string | null;

  @Column({ name: 'issued_by_user_id', type: 'uuid', nullable: true })
  issuedByUserId!: string | null;

  @Column({ name: 'revoked_reason', type: 'text', nullable: true })
  revokedReason!: string | null;

  @Column({ name: 'snapshot_data', type: 'json', nullable: true })
  snapshotData!: Record<string, unknown> | null;

  @Column({ name: 'document_hash', type: 'varchar', length: 64, nullable: true })
  documentHash!: string | null;

  @Column({ name: 'file_id', type: 'uuid', nullable: true })
  fileId!: string | null;

  @ManyToOne(() => MediaFile, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'file_id' })
  file!: MediaFile | null;

  @Column({ name: 'issued_at', type: 'timestamp', nullable: true })
  issuedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
