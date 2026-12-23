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
import { SectionStaff } from '@/modules/section-staffs/entities/section-staff.entity';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';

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

  @Column({ nullable: true })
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
    const now = Date.now();
    if (this.expiresAt && !(this.expiresAt.getTime() > now)) return false;
    const constraints = this.constraints ?? {};
    // Global endpoints cannot prove a resource belongs to a narrower scope.
    if (Object.keys(constraints).some((key) => key !== 'dateRange'))
      return false;
    if ('dateRange' in constraints) {
      const range = constraints.dateRange;
      if (
        !range ||
        !(Date.parse(range.from) <= now && now < Date.parse(range.to))
      )
        return false;
    }
    return true;
  }
}
