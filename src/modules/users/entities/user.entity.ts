import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  OneToOne,
  BeforeInsert,
} from 'typeorm';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { UserStatus } from '@/modules/users/enums/user-status.enum';
import * as bcrypt from 'bcrypt';
import { College } from '@/modules/colleges/entities/college.entity';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { Application } from '@/modules/applications/entities/application.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ type: 'varchar', unique: true, nullable: true })
  applicationNumber!: string | null;

  @OneToMany(() => Application, (application) => application.user)
  applications!: Application[];

  @Column()
  password!: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  mobileNumber!: string;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.APPLICANT,
  })
  role!: UserRole;

  @Column({
    type: 'enum',
    enum: UserStatus,
    default: UserStatus.PENDING_VERIFICATION,
  })
  status!: UserStatus;

  @OneToOne(() => College, (college) => college.user)
  college!: College;

  @OneToOne(() => SectionStaff, (staff) => staff.user)
  Staff!: SectionStaff;
  // For college users
  // @Column({ nullable: true })
  // collegeId!: string;

  // @Column({ nullable: true })
  // collegeName!: string;

  // @Column({ nullable: true })
  // sectionName!: string;

  // @Column({ nullable: true })
  // designation!: string;

  @Column({ default: false })
  isEmailVerified!: boolean;

  @Column({ type: 'varchar', nullable: true })
  emailVerificationToken!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  emailVerificationExpires!: Date | null;

  @Column({ type: 'varchar', nullable: true })
  resetPasswordToken!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  resetPasswordExpires!: Date | null;

  //   @OneToOne(() => Application, (application) => application.user)
  //   applications: Application;

  // Refresh token for JWT
  @Column({ type: 'varchar', nullable: true })
  // @Exclude()
  refreshToken!: string | null;

  @Column({ name: 'is_revoked', default: false })
  isRevoked!: boolean;

  // Profile information
  @Column({ nullable: true })
  profilePicture!: string;

  // @Column({ type: 'text', nullable: true })
  // address!: string;

  // @Column({ length: 100, nullable: true })
  // city!: string;

  // @Column({ length: 100, nullable: true })
  // state!: string;

  // @Column({ length: 10, nullable: true })
  // pincode!: string;

  // @Column({ type: 'date', nullable: true })
  // dateOfBirth!: Date;

  // @Column({ length: 20, nullable: true })
  // gender!: string;

  // Login tracking
  @Column({ nullable: true })
  lastLoginAt!: Date;

  @Column({ nullable: true })
  lastLoginIp!: string;

  @Column({ default: 0 })
  loginAttempts!: number;

  @Column({ type: 'timestamp', nullable: true })
  lockedUntil!: Date | null;

  @Column({ type: 'varchar', name: 'ip_address', length: 45, nullable: true })
  ipAddress!: string | null;

  @Column({ name: 'user_agent', type: 'text', nullable: true })
  userAgent!: string | null;

  // Metadata
  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, any>;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  deletedAt!: Date | null;

  toJSON() {
    const {
      password,
      refreshToken,
      emailVerificationToken,
      resetPasswordToken,
      ...safe
    } = this;
    return safe;
  }

  @BeforeInsert()
  // @BeforeUpdate()
  async hashPassword() {
    if (this.password && !this.password.startsWith('$2b$')) {
      const salt = await bcrypt.genSalt(10);
      this.password = await bcrypt.hash(this.password, salt);
    }
  }

  async validatePassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.password);
  }

  isLocked(): boolean {
    if (!this.lockedUntil) return false;
    return this.lockedUntil > new Date();
  }

  incrementLoginAttempt() {
    this.loginAttempts += 1;

    if (this.loginAttempts >= 5) {
      this.lockedUntil = new Date(Date.now() + 30 * 60 * 1000);
    }
  }

  resetLoginAttempts() {
    this.loginAttempts = 0;
    this.lockedUntil = null;
  }
}
