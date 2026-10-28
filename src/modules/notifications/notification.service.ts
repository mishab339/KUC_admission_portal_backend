import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Notification,
} from '@/modules/notifications/entities/notification.entity';
import { DataSource, Repository } from 'typeorm';
import { NotificationUserMap } from '@/modules/notifications/entities/notification-user-map.entity';
import {
  CreateNotificationDto,
  UpdateNotificationDto,
} from '@/modules/notifications/dto/create-notification.dto';
import { NotificationGateway } from '@/modules/notifications/notification.gateway';
import { NotificationTargetType } from '@/modules/notifications/enums/target-type.enum';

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
        const CHUNK_SIZE = 1000;
        for (let i = 0; i < recipientIds.length; i += CHUNK_SIZE) {
          const chunk = recipientIds.slice(i, i + CHUNK_SIZE);
          const mapEntities = chunk.map((userId) => ({
            notificationId: notification.id,
            userId,
            isRead: false,
          }));

          await queryRunner.manager
            .createQueryBuilder()
            .insert()
            .into(NotificationUserMap)
            .values(mapEntities)
            .execute();

          // const maps = chunk.map((userId) =>
          //   queryRunner.manager.create(NotificationUserMap, {
          //     notificationId: notification.id,
          //     userId,
          //     isRead: false,
          //   }),
          // );
          // await queryRunner.manager.save(maps);
        }
      }

      await queryRunner.commitTransaction();

      // 4. Push over WebSocket (outside transaction – fire and forget)
      this.sendSocketNotification(
        notification,
        recipientIds,
        dto.targetType,
        dto.targetValue,
      );

      this.logger.log(
        `Notification "${notification.id}" created -> ${recipientIds.length} recipients (${dto.targetType})`,
      );

      return notification;
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      this.logger.error(
        `Failed to create notification: ${error.message}`,
        error.stack,
      );
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        'Failed to process and broadcast notification',
      );
    } finally {
      await queryRunner.release();
    }
  }

  async updateNotification(
    id: string,
    dto: UpdateNotificationDto,
    updatedBy?: string,
  ): Promise<Notification> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const notification = await queryRunner.manager.findOne(Notification, {
        where: { id },
      });

      if (!notification) {
        throw new NotFoundException(`Notification is not found`);
      }

      const isTargetingChanged =
        (dto.targetType && dto.targetType !== notification.targetType) ||
        (dto.targetValue !== undefined &&
          dto.targetValue !== notification.targetValue);
      const newTargetType = dto.targetType ?? notification.targetType;
      const newTargetValue = dto.targetValue ?? notification.targetValue;

      Object.assign(notification, {
        ...dto,
        updatedBy: updatedBy,
      });

      const updatedNotification = await queryRunner.manager.save(notification);

      let activeRecipientIds: string[] = [];
      let existingRecipientIds: string[] = [];

      if (isTargetingChanged) {
        this.validateTargetValue(newTargetType, newTargetValue);

        const newRecipientIds = await this.resolveRecipients(
          newTargetType,
          newTargetValue,
        );

        activeRecipientIds = newRecipientIds;

        const newRecipientSet = new Set(newRecipientIds);

        const existingMap = await queryRunner.manager.find(
          NotificationUserMap,
          {
            where: { notificationId: notification.id },
            select: ['userId', 'id'],
          },
        );

        const existingUserIds = new Set(existingMap.map((map) => map.userId));

        existingRecipientIds = existingMap.map((map) => map.userId);

        const mapsToDelete = existingMap.filter(
          (map) => !newRecipientSet.has(map.userId),
        );
        const userIdsToInsert = newRecipientIds.filter((userId) =>
          existingUserIds.has(userId),
        );

        if (mapsToDelete.length > 0) {
          await queryRunner.manager.remove(NotificationUserMap, mapsToDelete);
        }

        if (userIdsToInsert.length > 0) {
          const CHUNK_SIZE = 1000;
          for (let i = 0; i < userIdsToInsert.length; i += CHUNK_SIZE) {
            const chunk = userIdsToInsert.slice(i, i + CHUNK_SIZE);

            const mapEntities = chunk.map((userId) => ({
              notificationId: notification.id,
              userId,
              isRead: false,
            }));

            await queryRunner.manager
              .createQueryBuilder()
              .insert()
              .into(NotificationUserMap)
              .values(mapEntities)
              .execute();
          }
        }
      } else {
        activeRecipientIds = existingRecipientIds;
      }

      await queryRunner.commitTransaction();

      this.sendSocketNotification(
        updatedNotification,
        activeRecipientIds,
        newTargetType,
        newTargetValue,
      );
      return updatedNotification;
    } catch (error: any) {
      this.logger.error(
        `Failed to update notification "${id}": ${error.message}`,
        error.stack,
      );
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Failed to update notification with ID "${id}"`,
      );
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

  async unreadCount(userId: string): Promise<number> {
    return this.userMapRepo.count({ where: { userId, isRead: false } });
  }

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

  async remove(
    notificationId: string,
    requesterId: string,
    requesterRole: string,
  ): Promise<void> {
    const notification = await this.notificationRepo.findOne({
      where: { id: notificationId },
    });

    if (!notification) throw new NotFoundException('Notification not found');

    if (requesterRole !== 'admin' && notification.createdBy !== requesterId) {
      throw new ForbiddenException(
        'You do not have permission to delete this notification',
      );
    }
    await this.notificationRepo.remove(notification);
  }

  async findAll(): Promise<Notification[]> {
    return this.notificationRepo.find({ order: { createdAt: 'DESC' } });
  }

  private validateTargetValue(
    targetType: NotificationTargetType,
    targetValue?: string | null,
  ): void {
    const requiresValue = [
      NotificationTargetType.INDIVIDUAL,
      NotificationTargetType.ROLE,
    ];

    if (requiresValue.includes(targetType) && !targetValue) {
      throw new BadRequestException(
        `targetValue is required when targetType is "${targetType}"`,
      );
    }
  }

  private async resolveRecipients(
    targetType: NotificationTargetType,
    targetValue?: string | null,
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
      // case NotificationTargetType.COLLEGES: {
      //   const rows = await this.dataSource.query(
      //     `SELECT id FROM \`${userTable}\` WHERE college_id = ? AND status = active`,
      //     [targetValue],
      //   );
      //   return rows.map((r: any) => r.id);
      // }
      // case NotificationTargetType.SECTION: {
      //   const rows = await this.dataSource.query(
      //     `SELECT id FROM \`${userTable}\` WHERE section_id = ? AND status = "active"`,
      //     [targetValue],
      //   );
      //   return rows.map((r: any) => r.id);
      // }
      case NotificationTargetType.INDIVIDUAL: {
        return targetValue ? [targetValue] : [];
      }

      default:
        return [];
    }
  }

  private sendSocketNotification(
    notification: Notification,
    recipientIds: string[],
    targetType: NotificationTargetType,
    targetValue?: string | null,
  ): void {
    setImmediate(async () => {
      try {
        await this.gateway.broadcastNotification(
          notification,
          recipientIds,
          targetType,
          targetValue,
        );
      } catch (wsError: any) {
        this.logger.error(
          `WebSocket broadcast failed for notification "${notification.id}": ${wsError.message}`,
          wsError.stack,
        );
      }
    });
  }
}
