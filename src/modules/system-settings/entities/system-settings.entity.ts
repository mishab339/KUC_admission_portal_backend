// modules/system-settings/entities/system-setting.entity.ts

import {
  Entity,
  PrimaryColumn,
  Column,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { SettingDataType } from '@/modules/system-settings/enums/system-settings.enum';

@Entity('system_settings')
export class SystemSetting {
  // e.g., 'OPTION_CORRECTION_WINDOW_ACTIVE', 'OPTION_CORRECTION_END_DATE'
  @PrimaryColumn({ type: 'varchar', length: 100 })
  key!: string;

  @Column({ type: 'text' })
  value!: string;

  @Column({
    type: 'enum',
    enum: SettingDataType,
    default: SettingDataType.STRING,
  })
  dataType!: SettingDataType;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description!: string | null;

  @Column({ name: 'updated_by_admin_id', type: 'uuid', nullable: true })
  updatedByAdminId!: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt!: Date;
}