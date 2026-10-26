import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Notification,
  NotificationTargetType,
} from '@/modules/notifications/entities/notification.entity';
import { DataSource, Repository } from 'typeorm';
import { NotificationUserMap } from '@/modules/notifications/entities/notification-user-map.entity';
import { CreateNotificationDto } from '@/modules/notifications/dto/create-notification.dto';
import { NotificationGateway } from '@/modules/notifications/notification.gateway';

/**
 * Minimal shape expected from your User entity / auth layer.
 * Adjust to match your actual User entity fields.
 */
export interface UserRef {
  id: string;
  role: string; // e.g. 'student' | 'staff' | 'admin'
  collegeId?: string;
  sectionId?: string;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepo: Repository<Notification>,

    @InjectRepository(NotificationUserMap)
    private readonly userMapRepo: Repository<NotificationUserMap>,

    private readonly dataSource: DataSource,
    private readonly gateway: NotificationGateway,
  ) {}

  // ─────────────────────────────────────────────────────────────
  // CREATE
  // ─────────────────────────────────────────────────

  /**
   * Create a notification and immediately push it to all target recipients
   * over WebSocket.
   */
  async create(dto: CreateNotificationDto, createdBy: string) {
    
    this.validateTargetValue(dto.targetType, dto.targetValue);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const notification = queryRunner.manager.create(Notification, {
        title: dto.title,
        description: dto.description,
        targetType: dto.targetType,
        targetValue: dto.targetValue ?? null,
        createdBy,
      });
      await queryRunner.manager.save(notification);

      // 2. Resolve recipient user IDs
      const recipientIds = await this.resolveRecipients(
        dto.targetType,
        dto.targetValue,
      );

      //3. Bulk-insert notification_user_map rows
      if (recipientIds.length > 0) {
        const maps = recipientIds.map((userId) =>
          queryRunner.manager.create(NotificationUserMap, {
            notificationId: notification.id,
            userId,
            isRead: false,
          }),
        );
        await queryRunner.manager.save(maps);
      }

      await queryRunner.commitTransaction();

      // 4. Push over WebSocket (outside transaction – fire and forget)
      this.gateway.broadcastNotification(
        notification,
        recipientIds,
        dto.targetType,
        dto.targetValue,
      );
      this.logger.log(
        `Notification "${notification.id}" created -> ${recipientIds.length} recipients (${dto.targetType})`,
      );
      return notification;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      if (error instanceof Error) {
        this.logger.error(`Failed to create notification: ${error.message}`);
        throw error;
      }
    } finally {
      await queryRunner.release();
    }
  }

  // ─────────────────────────────────────────────────────────────
  // READ – per user
  // ─────────────────────────────────────────────────────────────

  /** Return all notifications for a user with read/unread status */
  async findForUser(
    userId: string,
  ): Promise<Array<Notification & { isRead: boolean }>> {
    const maps = await this.userMapRepo.find({
      where: { userId },
      relations: ['notification'],
      order: { createdAt: 'DESC' },
    });

    return maps.map((m) => ({
      ...m.notification,
      isRead: m.isRead,
    }));
  }

  /** Count of unread notifications for a user (used by bell badge) */
  async unreadCount(userId: string): Promise<number> {
    return this.userMapRepo.count({ where: { userId, isRead: false } });
  }

  // ─────────────────────────────────────────────────────────────
  // MARK AS READ
  // ─────────────────────────────────────────────────────────────

  async markAsRead(notificationId: string, userId: string): Promise<void> {
    const map = await this.userMapRepo.findOne({
      where: { notificationId, userId },
    });
    if (!map)
      throw new NotFoundException('Notification not fount for this user');
    if (!map.isRead) {
      map.isRead = true;
      map.readAt = new Date();
      await this.userMapRepo.save(map);

      // Emit updated unread count to the user's personal socket room
      const unread = await this.unreadCount(userId);
      await this.gateway.emitUnreadCount(userId, unread);
    }
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.userMapRepo.update(
      { userId, isRead: false },
      { isRead: true, readAt: new Date() },
    );
    this.gateway.emitUnreadCount(userId, 0);
  }
  // ─────────────────────────────────────────────────────────────
  // DELETE (admin only)
  // ─────────────────────────────────────────────────────────────
  async remove(
    notificationId: string,
    requesterId: string,
    requesterRole: string,
  ): Promise<void> {
    const notification = await this.notificationRepo.findOne({
      where: { id: notificationId },
    });
    console.log(notification)
    if (!notification) throw new NotFoundException('Notification not found');
    if (requesterRole !== 'admin' && notification.createdBy !== requesterId) {
      throw new ForbiddenException(
        'You do not have permission to delete this notification',
      );
    }
    await this.notificationRepo.remove(notification);
  }

  // ─────────────────────────────────────────────────────────────
  // ADMIN – list all
  // ─────────────────────────────────────────────────────────────

  async findAll(): Promise<Notification[]> {
    return this.notificationRepo.find({ order: { createdAt: 'DESC' } });
  }

  private validateTargetValue(
    targetType: NotificationTargetType,
    targetValue?: string,
  ): void {
    const requiresValue = [
      NotificationTargetType.COLLEGES,
      NotificationTargetType.INDIVIDUAL,
      NotificationTargetType.ROLE,
      NotificationTargetType.SECTION,
    ];

    if (requiresValue.includes(targetType) && !targetValue) {
      throw new BadRequestException(
        `targetValue is required when targetType is "${targetType}"`,
      );
    }
  }

  // ─────────────────────────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────────────────────────

  /**
   * Resolve the list of user IDs that should receive this notification.
   *
   * This queries your existing users table. Adjust the query to match
   * your actual User entity/table name and column names.
   */

  private async resolveRecipients(
    targetType: NotificationTargetType,
    targetValue?: string,
  ): Promise<string[]> {
    const userTable = 'users';

    switch (targetType) {
      case NotificationTargetType.ALL: {
        const rows = await this.dataSource.query(
          `SELECT id FROM \`${userTable}\` WHERE status = "active"`,
        );
        return rows.map((r: any) => r.id);
      }
      case NotificationTargetType.ROLE: {
        const rows = await this.dataSource.query(
          `SELECT id FROM \`${userTable}\` WHERE role = ? AND status = "active"`,
          [targetValue],
        );
        return rows.map((r: any) => r.id);
      }
      case NotificationTargetType.COLLEGES: {
        const rows = await this.dataSource.query(
          `SELECT id FROM \`${userTable}\` WHERE college_id = ? AND status = active`,
          [targetValue],
        );
        return rows.map((r: any) => r.id);
      }
      case NotificationTargetType.SECTION: {
        const rows = await this.dataSource.query(
          `SELECT id FROM \`${userTable}\` WHERE section_id = ? AND status = "active"`,
          [targetValue],
        );
        return rows.map((r: any) => r.id);
      }
      case NotificationTargetType.INDIVIDUAL: {
        return targetValue ? [targetValue] : [];
      }

      default:
        return [];
    }
  }
}
