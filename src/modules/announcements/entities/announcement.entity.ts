import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AnnouncementPriority } from '@/modules/announcements/enums/announcement-priority.enum';
import { AnnouncementStatus } from '@/modules/announcements/enums/announcement-status.enum';
import { AnnouncementAudience } from '@/modules/announcements/enums/announcement-audience.enum';
import { UUID } from 'crypto';
import { AnnouncementAttachment } from '@/modules/announcements/interfaces/attachment.interface';
import { ViewerStats } from '@/modules/announcements/interfaces/viewer-status.interface';

@Entity('announcements')
@Index(['status', 'publishedAt'])
@Index(['priority'])
@Index(['targetAudience'])
export class Announcements {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 500 })
  title!: string;

  @Column({ type: 'text' })
  content!: string;

  @Column({ type: 'text', nullable: true })
  excerpt!: string; //short summery of listings

  @Column({
    type: 'enum',
    enum: AnnouncementPriority,
    default: AnnouncementPriority.MEDIUM,
  })
  priority!: AnnouncementPriority;

  @Column({
    type: 'enum',
    enum: AnnouncementStatus,
    default: AnnouncementStatus.PUBLISHED,
  })
  status!: AnnouncementStatus;

  @Column({
    type: 'enum',
    enum: AnnouncementAudience,
    default: AnnouncementAudience.ALL,
  })
  targetAudience!: AnnouncementAudience;

  // Attachments
  @Column({ type: 'json', nullable: true })
  attachments!: AnnouncementAttachment[];

  // External Links
  @Column({ type: 'simple-array', nullable: true })
  websiteLinks!: string[];

  //Featured Image/Banner
  @Column({type:"varchar", nullable: true })
  featuredImage!: string | null;

  //SEC & Display
  @Column({ type: 'simple-array', nullable: true })
  tags!: string[];

  @Column({ default: false })
  isPinned!: boolean; // Pin to top

  @Column({ default: false })
  isMarquee!: boolean; //show in scrolling Marquee

  @Column({ default: false })
  isPopup!: boolean; // show as a popup on login

  @Column({ default: false })
  sendNotification!: boolean; //send push notification

  @Column({ nullable: true })
  sendEmail!: boolean; //send email notification

  //scheduling
  @Column({ type: 'datetime', nullable: true })
  publishedAt!: Date | null;

  @Column({ type: 'datetime', nullable: true })
  scheduledAt!: Date; //auto-publish at this time

  @Column({ type: 'datetime', nullable: true })
  expiresAt!: Date; //auto-archive at this time

  @Column({ type: 'int', default: 0 })
  viewCount!: number;

  @Column({ type: 'int', default: 0 })
  clickCount!: number;

  @Column({ type: 'json', nullable: true })
  viewStatus!: ViewerStats;

  // Related Information
  @Column({ nullable: true })
  relatedCourseId!: string;

  @Column({ nullable: true })
  relatedDepartmentId!: string;

  @Column({ nullable: true })
  contactPerson!: string;

  @Column({ nullable: true })
  contactEmail!: string;

  @Column({ nullable: true })
  contactPhone!: string;

  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, any>;

  @Column({type:"varchar", nullable: true })
  createdBy!: string | null;

  @Column({type:"varchar", nullable: true })
  updatedBy!: string;

  @Column({type:"varchar", nullable: true })
  publishedBy!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  deletedAt!: Date | null;

  // virtual field for checking if  announcement is active
  get isActive(): boolean {
    if (this.status !== AnnouncementStatus.PUBLISHED) return false;
    if (!this.publishedAt) return false;
    if (this.publishedAt > new Date()) return false;
    if (this.expiresAt < new Date()) return false;
    return true;
  }

  // Virtual field for checking if announcement is expired
  get isExpired(): boolean {
    return this.expiresAt ? this.expiresAt < new Date() : false;
  }
}
