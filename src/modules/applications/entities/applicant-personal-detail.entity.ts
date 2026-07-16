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
import { Gender } from '../enum/gender.enum';
import { Application } from './application.entity';
import { DistrictEntity } from '../../master/entities/district.entity';
// import { VerificationStatus } from '../enum/verification-status.enum';
enum Nationality {
  INDIAN = 'indian',
  OTHERS = 'others',
}

@Entity()
export class ApplicantPersonalDetails {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'full_name', length: 150 })
  fullName!: string;

  @Column({ name: 'application_id', type: 'varchar', unique: true })
  applicationId!: string;

  @OneToOne(() => Application, (application) => application.personalDetails, {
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

  @Column({ name: 'father_name', length: 150, nullable: true })
  fatherName?: string;

  @Column({ name: 'mother_name', length: 150, nullable: true })
  motherName?: string;

  @Column({
    name: 'guardian_name',
    length: 150,
    nullable: true,
  })
  guardianName?: string;

  // Nationality & Residence
  @Column({
    name: 'is_keralite',
    default: true,
    nullable: true,
  })
  isKeralite?: boolean;

  @Column({
    length: 100,
    default: 'Indian',
    enum: Nationality,
  })
  nationality!: string;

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

  // @Column({
  //   length: 100,
  //   nullable: true,
  // })
  // district?: string;
  @Column({ name: 'district_id', nullable: true })
  districtId?: number;

  @ManyToOne(() => DistrictEntity)
  @JoinColumn({ name: 'district_id' })
  district!: DistrictEntity;

  @Column({
    length: 100,
    nullable: true,
  })
  state?: string;

  @Column({
    length: 10,
    nullable: true,
  })
  pincode?: string;

  // ── Verification flags ────────────────────────────────────────
  // @Column({
  //   name: 'mobile_verification_status',
  //   type: 'enum',
  //   enum: VerificationStatus,
  //   default: VerificationStatus.PENDING,
  // })
  // mobileVerificationStatus!: VerificationStatus;

  // @Column({
  //   name: 'aadhaar_verification_status',
  //   type: 'enum',
  //   enum: VerificationStatus,
  //   default: VerificationStatus.PENDING,
  // })
  // aadhaarVerificationStatus!: VerificationStatus;

  // @Column({
  //   name: 'email_verification_status',
  //   type: 'enum',
  //   enum: VerificationStatus,
  //   default: VerificationStatus.PENDING,
  // })
  // emailVerificationStatus!: VerificationStatus;

  // ── Metadata ──────────────────────────────────────────────────
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  // get isFullyVerified(): boolean {
  //   return (
  //     this.mobileVerificationStatus === VerificationStatus.VERIFIED &&
  //     this.aadhaarVerificationStatus === VerificationStatus.VERIFIED
  //   );
  // }
}
