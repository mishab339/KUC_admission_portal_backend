import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Notification } from '@/modules/notifications/entities/notification.entity';

@Entity('notification_user_map')
export class NotificationUserMap {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'notification_id' })
  notificationId!: string;

  /** The user who is a recipient of this notification */
  @Column({ name: 'user_id' })
  userId!: string;

  @Column({ name: 'is_read', default: false })
  isRead!: boolean;

  @Column({ name: 'read_at', nullable: true, type: 'timestamp' })
  readAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @ManyToOne(() => Notification, (n) => n.userMaps, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'notification_id' })
  notification!: Notification;
}
