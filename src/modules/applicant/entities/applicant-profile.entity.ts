import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Gender } from '@/modules/applicant/enum/applicant.enum';
import { Application } from '@/modules/applications/entities/application.entity';
import { District } from '@/modules/location/entities/district.entity';
import { State } from '@/modules/location/entities/state.entity';

// import { VerificationStatus } from '@/modules/applicant/enum/verification-status.enum';
enum Nationality {
  INDIAN = 'indian',
  OTHERS = 'others',
}

export enum SubmissionStatus {
  PENDING = 'pending', // Created at registration, no edits yet
  DRAFT = 'draft', // Saved at least once, not fully submitted
  SUBMITTED = 'submitted', // Fully submitted, pending admin review
  LOCKED = 'locked', // Admin has locked — no further edits
}

@Entity('applicant_profile')
export class ApplicantProfile {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'full_name', length: 150 })
  fullName!: string;

  @Column({ name: 'application_id', type: 'varchar', unique: true })
  applicationId!: string;

  @OneToOne(() => Application, (application) => application.applicantProfile, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @Column({ name: 'date_of_birth', type: 'date' })
  dateOfBirth!: Date;

  @Column({ type: 'enum', enum: Gender })
  gender!: Gender;

  @Column({ length: 150, unique: true })
  email!: string;

  @Column({ name: 'mobile_number', length: 10, unique: true })
  mobileNumber!: string;

  @Column({
    name: 'land_phone',
    length: 15,
    nullable: true,
  })
  landPhone?: string;

  @Column({ name: 'aadhaar_number', length: 12, unique: true })
  aadhaarNumber!: string;

  // Nationality & Residence
  @Column({
    name: 'is_keralite',
    default: true,
    nullable: true,
  })
  isKeralite?: boolean;

  @Column({
    type: 'enum',
    default: Nationality.INDIAN,
    enum: Nationality,
  })
  nationality!: Nationality;

  // Address
  @Column({
    name: 'house_name',
    length: 200,
    nullable: true,
  })
  houseName?: string;

  @Column({
    length: 200,
    nullable: true,
  })
  street?: string;

  @Column({
    length: 150,
    nullable: true,
  })
  place?: string;

  @Column({
    name: 'post_office',
    length: 150,
    nullable: true,
  })
  postOffice?: string;

  @Column({ type: 'varchar', nullable: true })
  taluk?: string | null;

  @Column({ name: 'district_id', nullable: true })
  districtId?: number;

  @ManyToOne(() => District)
  @JoinColumn({ name: 'district_id' })
  district!: District;

  @Column({
    name: 'state_id',
    nullable: true,
  })
  stateId?: number;

  @ManyToOne(() => State)
  @JoinColumn({ name: 'state_id' })
  state!: State;

  @Column({
    nullable: true,
  })
  pincode?: string;

  @Column({
    name: 'guardian_name',
    length: 150,
    nullable: true,
  })
  guardianName?: string;

  @Column({
    name: 'submission_status',
    type: 'enum',
    enum: SubmissionStatus,
    default: SubmissionStatus.PENDING,
  })
  submissionStatus!: SubmissionStatus;

  @Column({ name: 'submitted_at', type: 'timestamp', nullable: true })
  submittedAt!: Date | null;

  @Column({ name: 'last_saved_at', type: 'timestamp', nullable: true })
  lastSavedAt!: Date | null;
  // ── Metadata ──────────────────────────────────────────────────
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  // ── Computed helpers ─────────────────────────────────────────
  get isEditable(): boolean {
    return (
      this.submissionStatus === SubmissionStatus.PENDING ||
      this.submissionStatus === SubmissionStatus.DRAFT
    );
  }

  get isSubmitted(): boolean {
    return (
      this.submissionStatus === SubmissionStatus.SUBMITTED ||
      this.submissionStatus === SubmissionStatus.LOCKED
    );
  }
}
