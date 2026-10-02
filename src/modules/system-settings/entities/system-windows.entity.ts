import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';

/**
 * ONE table for every window concept in the system — application
 * registration, admission, option-edit, and whatever comes next —
 * distinguished by `type`. Avoids reinventing start/end/cancel/overlap
 * logic per window type, which is what a one-off OptionEditWindow entity
 * would have led to once ApplicationWindow, AdmissionWindow, etc. also
 * needed the same shape.
 *
 * Same as before: NO explicit status column. Whether a window is open is
 * always computed from startsAt/endsAt vs. NOW() — never flipped by a
 * scheduled job, which removes "the cron didn't run" as a failure mode.
 * `isCancelled` remains the one manual override.
 *
 * Overlap validation (see SystemWindowService) is scoped PER TYPE — an
 * ADMISSION window and an OPTION_EDIT window running concurrently is``
 * expected and fine; two OPTION_EDIT windows overlapping each other is not.
 */
@Entity('system_windows')
@Index('IDX_system_window_type_range', ['type', 'startsAt', 'endsAt'])
export class SystemWindow {
  @PrimaryGeneratedColumn('uuid')
  // id!: string;

  // @Column({ type: 'enum', enum: WindowType ,unique:true})
  // type!: WindowType;
  /**
   * Primary Key matching your SystemWindowKeys constant string
   * e.g., 'OPTION_EDIT', 'APPLICATION_REGISTRATION', 'ADMISSION_PAYMENT'
   */
  @PrimaryColumn({ type: 'varchar', length: 100 })
  key!: string;

  @Column({ type: 'varchar', length: 255 })
  label!: string;

  @Column({ type: 'datetime' })
  startsAt!: Date;

  @Column({ type: 'datetime' })
  endsAt!: Date;

  @Column({ default: false })
  isActive!: boolean;

  @Column({ type: 'varchar', length: 500, nullable: true })
  statusReason!: string | null; // e.g., "Disabled due to server maintenance"

  @Column({ name: 'updated_by_admin_id', type: 'uuid', nullable: true })
  updatedBy!: string | null;

  @Column({ type: 'uuid' })
  createdBy!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
