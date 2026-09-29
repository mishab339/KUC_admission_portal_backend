// src/modules/section-staff/entities/section-staff.entity.ts

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
  ManyToOne,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import { Exclude } from 'class-transformer';
import * as bcrypt from 'bcrypt';
import { SectionStaffPermission } from '@/modules/section-staffs/entities/section-staff-permission.entity';
import { LoginHistory } from '@/modules/section-staffs/entities/login-history.entity';
import { SectionName } from '@/modules/section-staffs/enum/section-name.enum';
import { SectionStaffStatus } from '@/modules/section-staffs/enum/section-staff-status.enum';
import { User } from '@/modules/users/entities/user.entity';


@Entity('section_staff')
@Index(['sectionName', 'status'])
export class SectionStaff {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @OneToOne(()=>User,(user)=>user.Staff,{
    onDelete:'CASCADE'
  })
  @JoinColumn({name:"userId"})
   user!:User

  @Column({ length: 100 })
  staffName!: string;

  @Column({ unique: true, length: 255 })
  email!: string;

  // @Column()
  // @Exclude() // Exclude from JSON responses
  // password!: string;

  @Column({
    type: 'enum',
    enum: SectionName,
  })
  sectionName!: SectionName;

  @Column({ length: 100, nullable: true })
  designation!: string;

  @Column({ length: 15, nullable: true })
  phoneNumber!: string;

  @Column({ length: 15, nullable: true })
  alternatePhone!: string;

  @Column({
    type: 'enum',
    enum: SectionStaffStatus,
    default: SectionStaffStatus.PENDING_ACTIVATION,
  })
  status!: SectionStaffStatus;

  @Column({ length: 50, nullable: true })
  employeeId!: string;

  @Column({ nullable: true })
  profilePicture!: string;

  // Department/Office Details
  @Column({ length: 100, nullable: true })
  department!: string;

  @Column({ type: 'text', nullable: true })
  address!: string;

  @Column({ type: 'date', nullable: true })
  dateOfJoining!: Date;

  @Column({ type: 'date', nullable: true })
  dateOfBirth!: Date;

  // // Security
  // @Column({ default: false })
  // isEmailVerified!: boolean;

  // @Column({ default: false })
  // isTwoFactorEnabled!: boolean;

  // @Column({ nullable: true })
  // @Exclude()
  // twoFactorSecret!: string;

  // @Column({ nullable: true })
  // @Exclude()
  // passwordResetToken!: string;

  // @Column({ type: 'datetime', nullable: true })
  // passwordResetExpires!: Date;

  // @Column({ nullable: true })
  // @Exclude()
  // activationToken!: string;

  // @Column({ type: 'datetime', nullable: true })
  // activationTokenExpires!: Date;

  // @Column({ type: 'datetime', nullable: true })
  // lastPasswordChange!: Date;

  // @Column({ default: false })
  // mustChangePassword!: boolean; // Force password change on next login

  // Session Management
  // @Column({ nullable: true })
  // @Exclude()
  // refreshToken!: string;

  // @Column({ type: 'datetime', nullable: true })
  // lastLoginAt!: Date;

  // @Column({ nullable: true })
  // lastLoginIp!: string;

  // @Column({ default: 0 })
  // loginAttempts!: number;

  // @Column({ type: 'datetime', nullable: true })
  // lockedUntil!: Date | null;

  // Permissions Relationship
  @OneToMany(() => SectionStaffPermission, (permission) => permission.staff, {
    cascade: true,
  })
  permissions!: SectionStaffPermission[];

  // // Login History Relationship
  // @OneToMany(() => LoginHistory, (history) => history.staff)
  // loginHistory!: LoginHistory[];

  // Supervisor (Reporting)
  @ManyToOne(() => SectionStaff, { nullable: true })
  @JoinColumn({ name: 'supervisorId' })
  supervisor!: SectionStaff;

  @Column({ nullable: true })
  supervisorId!: string;

  // Metadata
  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, any>;

  // Notifications Preferences
  @Column({ type: 'json', nullable: true })
  notificationPreferences!: {
    email: boolean;
    sms: boolean;
    push: boolean;
    loginAlerts: boolean;
    systemAlerts: boolean;
  };

  // Audit
  @Column()
  createdBy!: string; // Admin who created this staff

  @Column({ nullable: true })
  updatedBy!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  deletedAt!: Date;

  // Virtual field - full name
  get fullName(): string {
    return this.staffName;
  }

  // // Check if account is locked
  // isLocked(): boolean {
  //   if (!this.lockedUntil) return false;
  //   return this.lockedUntil > new Date();
  // }

  // Increment login attempts
  // incrementLoginAttempts(): void {
  //   this.loginAttempts += 1;

  //   // Lock account after 5 failed attempts for 30 minutes
  //   if (this.loginAttempts >= 5) {
  //     this.lockedUntil = new Date(Date.now() + 30 * 60 * 1000);
  //   }
  // }

  // Reset login attempts
  // resetLoginAttempts(): void {
  //   this.loginAttempts = 0;
  //   this.lockedUntil = null;
  // }

  // Validate password
  // async validatePassword(password: string): Promise<boolean> {
  //   return bcrypt.compare(password, this.password);
  // }

  // Check if password change is required
  // needsPasswordChange(): boolean {
  //   if (this.mustChangePassword) return true;

  //   // Force change every 90 days
  //   if (this.lastPasswordChange) {
  //     const daysSinceChange =
  //       (Date.now() - this.lastPasswordChange.getTime()) /
  //       (1000 * 60 * 60 * 24);
  //     return daysSinceChange > 90;
  //   }

  //   return false;
  // }
}
