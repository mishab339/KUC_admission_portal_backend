// ============================================
// ACTIVITY LOG ENTITY
// ============================================

// src/modules/section-staff/entities/activity-log.entity.ts
import {
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';
import { PermissionModule } from './section-staff-permission.entity';

export enum ActivityType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  VIEW = 'view',
  EXPORT = 'export',
  IMPORT = 'import',
  EXECUTE = 'execute',
  APPROVE = 'approve',
  REJECT = 'reject',
  LOGIN = 'login',
  LOGOUT = 'logout',
  PASSWORD_CHANGE = 'password_change',
  PERMISSION_CHANGE = 'permission_change',
}

export enum ActivityStatus {
  SUCCESS = 'success',
  FAILED = 'failed',
  PARTIAL = 'partial',
}

@Entity('activity_logs')
@Index(['staffId', 'performedAt'])
@Index(['module', 'activityType'])
@Index(['performedAt'])
export class ActivityLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  @Index()
  staffId!: string;

  @Column({ length: 255 })
  staffName!: string;

  @Column({ length: 255 })
  staffEmail!: string;

  @Column({
    type: 'enum',
    enum: PermissionModule,
  })
  @Index()
  module!: PermissionModule;

  @Column({
    type: 'enum',
    enum: ActivityType,
  })
  @Index()
  activityType!: ActivityType;

  @Column({
    type: 'enum',
    enum: ActivityStatus,
  })
  status!: ActivityStatus;

  @Column({ type: 'text' })
  description!: string;

  // What was affected
  @Column({ nullable: true })
  entityType!: string; // e.g., 'College', 'Student', 'Application'

  @Column({ nullable: true })
  entityId!: string;

  @Column({ type: 'json', nullable: true })
  oldValues!: Record<string, any>; // Before change

  @Column({ type: 'json', nullable: true })
  newValues!: Record<string, any>; // After change

  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, any>;

  // Request details
  @Column({ nullable: true })
  ipAddress!: string;

  @Column({ type: 'text', nullable: true })
  userAgent!: string;

  @Column({ nullable: true })
  requestMethod!: string; // GET, POST, PUT, DELETE

  @Column({ type: 'text', nullable: true })
  requestUrl!: string;

  @Column({ type: 'int', nullable: true })
  responseCode!: number;

  @Column({ type: 'int', nullable: true })
  executionTime!: number; // milliseconds

  @Column({ type: 'text', nullable: true })
  errorMessage!: string;

  @Column({ type: 'datetime' })
  @Index()
  performedAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;
}
