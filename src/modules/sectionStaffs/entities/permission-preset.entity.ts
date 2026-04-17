// ============================================
// PERMISSION PRESET ENTITY (Optional)
// ============================================

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  PermissionModule,
  PermissionAction,
} from './section-staff-permission.entity';
import { SectionName } from './section-staff.entity';

// src/modules/section-staff/entities/permission-preset.entity.ts

@Entity('permission_presets')
export class PermissionPreset {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 100, unique: true })
  name!: string; // e.g., "Admission Officer", "Data Entry Operator"

  @Column({ type: 'text', nullable: true })
  description!: string;

  @Column({
    type: 'enum',
    enum: SectionName,
    nullable: true,
  })
  sectionName!: SectionName;

  @Column({ type: 'json' })
  permissions!: {
    module: PermissionModule;
    actions: PermissionAction[];
    constraints?: any;
  }[];

  @Column({ default: true })
  isActive!: boolean;

  @Column()
  createdBy!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
