// ============================================
// LOGIN HISTORY ENTITY
// ============================================

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { LoginStatus } from '@/modules/section-staffs/enum/login-status.enum';
import { LoginMethod } from '@/modules/section-staffs/enum/login-method.enum';

// src/modules/section-staff/entities/login-history.entity.ts

// export enum LoginStatus {
//   SUCCESS = 'success',
//   FAILED = 'failed',
//   BLOCKED = 'blocked',
//   TWO_FACTOR_REQUIRED = 'two_factor_required',
//   PASSWORD_CHANGE_REQUIRED = 'password_change_required',
// }

// export enum LoginMethod {
//   PASSWORD = 'password',
//   TWO_FACTOR = 'two_factor',
//   SSO = 'sso',
//   API_TOKEN = 'api_token',
// }

@Entity('login_history')
@Index(['staffId', 'loginAt'])
@Index(['ipAddress'])
@Index(['status'])
export class LoginHistory {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // @ManyToOne(() => SectionStaff, (staff) => staff.loginHistory, {
  //   onDelete: 'CASCADE',
  // })
  // @JoinColumn({ name: 'staffId' })
  // staff!: SectionStaff;

  @Column()
  @Index()
  staffId!: string;

  @Column({
    type: 'enum',
    enum: LoginStatus,
  })
  status!: LoginStatus;

  @Column({
    type: 'enum',
    enum: LoginMethod,
  })
  method!: LoginMethod;

  @Column({ nullable: true })
  ipAddress!: string;

  @Column({ type: 'text', nullable: true })
  userAgent!: string;

  @Column({ nullable: true })
  deviceInfo!: string;

  @Column({ nullable: true })
  location!: string; // City, Country from IP

  @Column({ nullable: true })
  browser!: string;

  @Column({ nullable: true })
  os!: string;

  @Column({ type: 'text', nullable: true })
  failureReason!: string; // Reason for failed login

  @Column({ type: 'datetime', nullable: true })
  logoutAt!: Date;

  @Column({ type: 'int', default: 0 })
  sessionDuration!: number; // in seconds

  // Security flags
  @Column({ default: false })
  isSuspicious!: boolean; // Flagged by security system

  @Column({ default: false })
  isNewDevice!: boolean;

  @Column({ default: false })
  isNewLocation!: boolean;

  @Column({ type: 'datetime' })
  @Index()
  loginAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;
}
