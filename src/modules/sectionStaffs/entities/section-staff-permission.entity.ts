// src/modules/section-staff/entities/section-staff-permission.entity.ts

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { SectionStaff } from './section-staff.entity';

// Permission Modules
export enum PermissionModule {
  DASHBOARD = 'dashboard',
  COLLEGES = 'colleges',
  COURSES = 'courses',
  STUDENTS = 'students',
  APPLICATIONS = 'applications',
  ALLOTMENT = 'allotment',
  RANK_LIST = 'rank_list',
  DATABASE = 'database',
  SYSTEM_LOGS = 'system_logs',
  STUDENT_VERIFICATION = 'student_verification',
  REPORTS = 'reports',
  NOTIFICATIONS = 'notifications',
  SETTINGS = 'settings',
  USER_MANAGEMENT = 'user_management',
  FLASH_NEWS = 'flash_news',
  DEPARTMENTS = 'departments',
  PAYMENTS = 'payments',
  DOCUMENTS = 'documents',
}

// Permission Actions
export enum PermissionAction {
  VIEW = 'view',
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  EXECUTE = 'execute', // For special operations like run allotment
  EXPORT = 'export',
  IMPORT = 'import',
  APPROVE = 'approve',
  REJECT = 'reject',
}

@Entity('section_staff_permissions')
@Index(['staffId', 'module'])
@Index(['module', 'action'])
export class SectionStaffPermission {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => SectionStaff, (staff) => staff.permissions, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'staffId' })
  staff!: SectionStaff;

  @Column()
  staffId!: string;

  @Column({
    type: 'enum',
    enum: PermissionModule,
  })
  @Index()
  module!: PermissionModule;

  @Column({
    type: 'enum',
    enum: PermissionAction,
  })
  action!: PermissionAction;

  @Column({ default: true })
  isGranted!: boolean;

  // Optional: Permission constraints (e.g., can only view own section's data)
  @Column({ type: 'json', nullable: true })
  constraints!: {
    sectionOnly?: boolean; // Can only access their own section data
    collegeIds?: string[]; // Can only access specific colleges
    departmentIds?: string[]; // Can only access specific departments
    dateRange?: { from: string; to: string }; // Time-based access
    maxRecords?: number;
  };

  // Metadata
  @Column({ type: 'text', nullable: true })
  description!: string;

  @Column({ type: 'datetime', nullable: true })
  expiresAt!: Date; // Temporary permissions

  @Column()
  grantedBy!: string; // Admin who granted this permission

  @Column({ nullable: true })
  revokedBy!: string;

  @Column({ type: 'datetime', nullable: true })
  revokedAt!: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  // Check if permission is valid
  isValid(): boolean {
    if (!this.isGranted) return false;
    if (this.revokedAt) return false;
    if (this.expiresAt && this.expiresAt < new Date()) return false;
    return true;
  }
}
