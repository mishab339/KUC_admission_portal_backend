import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { OtpType } from '../enum/otp-type.enum';
import { OtpStatus } from '../enum/otp-status.enum';

@Entity('otp_logs')
@Index(['reference', 'type', 'status'])
export class OtpLogs {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Mobile number, Aadhaar number, or email — the target */
  @Column({ length: 150 })
  reference!: string;

  @Column({ type: 'enum', enum: OtpType })
  type!: OtpType;

  /** Hashed OTP stored — never plain text */
  @Column({ name: 'otp_hash', length: 255 })
  otpHash!: string;

  @Column({ type: 'enum', enum: OtpStatus, default: OtpStatus.PENDING })
  status!: OtpStatus;

  @Column({ name: 'expires_at', type: 'timestamp' })
  expiresAt!: Date;

  @Column({ name: 'attempts', default: 0 })
  attempts!: number;

  /** Max allowed verify attempts per OTP */
  @Column({ name: 'max_attempts', default: 3 })
  maxAttempts!: number;

  @Column({type:'varchar', name: 'ip_address', length: 45, nullable: true })
  ipAddress!: string | null;

  @Column({ name: 'verified_at', type: 'timestamp', nullable: true })
  verifiedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  get isExpired(): boolean {
    return new Date() > new Date(this.expiresAt);
  }

  get isMaxAttemptReached(): boolean {
    return this.attempts >= this.maxAttempts;
  }
}
