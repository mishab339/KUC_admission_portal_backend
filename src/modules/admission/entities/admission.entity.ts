import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import {
  Allotment,
  AllotmentQuotaType,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { User } from '@/modules/users/entities/user.entity';

export enum AdmissionType {
  TEMPORARY = 'TEMPORARY',
  PERMANENT = 'PERMANENT',
}

export enum AdmissionStatus {
  UPGRADED = 'UPGRADED',
  ACTIVE = 'ACTIVE',
  WITHDRAWAL_REQUESTED = 'WITHDRAWAL_REQUESTED',
  WITHDRAWN = 'WITHDRAWN',
  CANCELLED = 'CANCELLED',
}

@Entity({ name: 'admissions' })
@Index(['collegeCourseId', 'status'])
export class Admission {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({
    name: 'admission_type',
    type: 'varchar',
    length: 16,
    default: AdmissionType.PERMANENT,
  })
  admissionType!: AdmissionType;

  @Column({
    name: 'permanent_admission_date',
    type: 'datetime',
    nullable: true,
  })
  permanentAdmissionDate!: Date | null;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @ManyToOne(() => Application, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @Column({ name: 'allotment_id', type: 'uuid', unique: true })
  allotmentId!: string;

  @ManyToOne(() => Allotment, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'allotment_id' })
  allotment!: Allotment;

  @Column({ name: 'college_course_id', type: 'uuid' })
  collegeCourseId!: string;

  @ManyToOne(() => CollegeCourse, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'college_course_id' })
  collegeCourse!: CollegeCourse;

  @Column({
    name: 'admission_number',
    type: 'varchar',
    length: 64,
    unique: true,
    nullable: true,
  })
  admissionNumber!: string | null;

  @Column({ name: 'admitted_quota', type: 'varchar', length: 50 })
  admittedQuota!: AllotmentQuotaType;

  @Column({ name: 'admission_date', type: 'datetime' })
  admissionDate!: Date;

  @Column({ name: 'verified_by', type: 'uuid', nullable: true })
  verifiedBy!: string | null;

  @Column({ type: 'varchar', length: 32 })
  status!: AdmissionStatus;

  @Column({ name: 'ended_at', type: 'datetime', nullable: true })
  endedAt!: Date | null;

  @Column({
    name: 'active_application_id',
    type: 'varchar',
    length: 36,
    nullable: true,
    unique: true,
    generatedType: 'STORED',
    asExpression:
      "CASE WHEN status IN ('ACTIVE','WITHDRAWAL_REQUESTED') THEN application_id ELSE NULL END",
    insert: false,
    update: false,
  })
  activeApplicationId!: string | null;

  @Column({
    name: 'active_user_id',
    type: 'varchar',
    length: 36,
    nullable: true,
    unique: true,
    generatedType: 'STORED',
    asExpression:
      "CASE WHEN status IN ('ACTIVE','WITHDRAWAL_REQUESTED') THEN user_id ELSE NULL END",
    insert: false,
    update: false,
  })
  activeUserId!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
