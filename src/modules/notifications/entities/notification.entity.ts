import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { NotificationUserMap } from '@/modules/notifications/entities/notification-user-map.entity';

export enum NotificationTargetType {
  ALL = 'all',
  ROLE = 'role',
  // COLLEGES = 'college',
  // SECTION = 'section',
  INDIVIDUAL = 'individual',
}

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 255 })
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  /** Who created this notification (admin/staff user id) */
  @Column({ name: 'created_by', nullable: true })
  createdBy!: string;

  /** Who created this notification (admin/staff user id) */
  @Column({ name: 'updated_by', nullable: true })
  updatedBy!: string;

  @Column({
    type: 'enum',
    enum: NotificationTargetType,
    default: NotificationTargetType.ALL,
    name: 'target_type',
  })
  targetType!: NotificationTargetType;

  /**
   * Contextual target value:
   *  - targetType = ROLE     → 'student' | 'staff'
   *  - targetType = COLLEGE  → college id
   *  - targetType = SECTION  → section id
   *  - targetType = INDIVIDUAL → user id
   *  - targetType = ALL      → null
   */

  @Column({ type: 'varchar', name: 'target_value', nullable: true })
  targetValue!: string | null;

  @OneToMany(() => NotificationUserMap, (map) => map.notification, {
    cascade: true,
  })
  userMaps!: NotificationUserMap[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
