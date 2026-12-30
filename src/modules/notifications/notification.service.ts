import { FilterNotificationDto } from './dto/filter-notification.dto';
import { User } from '../users/entities/user.entity';
import { UserStatus } from '../users/enums/user-status.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { isUUID } from 'class-validator';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Notification } from '@/modules/notifications/entities/notification.entity';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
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
    if (dto.targetType === NotificationTargetType.ALL) dto.targetValue = undefined;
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
        queryRunner.manager, dto.targetType,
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

          const data = await queryRunner.manager
            .createQueryBuilder()
            .insert()
            .into(NotificationUserMap)
            .values(mapEntities)
            .execute();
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
    updatedBy: string,
    role: UserRole,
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

      if (role !== UserRole.ADMIN && (!updatedBy || notification.createdBy !== updatedBy))
        throw new ForbiddenException('You can only edit your own notifications.');

      const newTargetType = dto.targetType ?? notification.targetType;
      const newTargetValue = newTargetType === NotificationTargetType.ALL
        ? null
        : dto.targetValue ?? (newTargetType === notification.targetType ? notification.targetValue : null);
      this.validateTargetValue(newTargetType, newTargetValue);
      const isTargetingChanged =
        newTargetType !== notification.targetType || newTargetValue !== notification.targetValue;

      Object.assign(notification, {
        ...dto,
        targetType: newTargetType,
        targetValue: newTargetValue,
        updatedBy: updatedBy,
      });

      const updatedNotification = await queryRunner.manager.save(notification);

      let activeRecipientIds: string[] = [];

      const existingMap = await queryRunner.manager.find(NotificationUserMap, {
        where: { notificationId: notification.id },
        select: ['userId', 'id'],
      });

      const existingRecipientIds: string[] = existingMap.map(
        (map) => map.userId,
      );

      if (isTargetingChanged) {


        const newRecipientIds = await this.resolveRecipients(
          queryRunner.manager, newTargetType,
          newTargetValue,
        );

        activeRecipientIds = newRecipientIds;

        const newRecipientSet = new Set(newRecipientIds);
        const existingRecipientSet = new Set(existingRecipientIds);

        const mapsToDelete = existingMap.filter(
          (map) => !newRecipientSet.has(map.userId),
        );

        const userIdsToInsert = newRecipientIds.filter(
          (userId) => !existingRecipientSet.has(userId),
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
      if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
      if (error instanceof BadRequestException) throw error;
      this.logger.error(
        `Failed to update notification "${id}": ${error.message}`,
        error.stack,
      );
      if (error instanceof NotFoundException || error instanceof ForbiddenException) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Failed to update notification with ID "${id}"`,
      );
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

  async inbox(userId: string, { page = 1, limit = 10, search }: FilterNotificationDto) {
    if (!userId) throw new ForbiddenException();
    const query = this.userMapRepo.createQueryBuilder('recipient')
      .innerJoinAndSelect('recipient.notification', 'notification')
      .where('recipient.userId = :userId', { userId });
    if (search?.trim()) {
      query.andWhere('(notification.title LIKE :term OR notification.description LIKE :term)', {
        term: '%' + search.trim() + '%',
      });
    }
    const [rows, totalItems] = await query.orderBy('recipient.createdAt', 'DESC')
      .addOrderBy('recipient.id', 'DESC').skip((page - 1) * limit).take(limit).getManyAndCount();
    return {
      data: rows.map(({notification, isRead}) => ({
        id: notification.id, title: notification.title, description: notification.description,
        createdAt: notification.createdAt, isRead,
      })),
      meta: { totalItems, totalPages: Math.ceil(totalItems / limit) },
    };
  }

  async findAll({ page = 1, limit = 10, search }: FilterNotificationDto, createdBy?: string) {
    const query = this.notificationRepo.createQueryBuilder('notification');
    if (search?.trim()) {
      const conditions = ['title', 'description', 'targetType', 'targetValue'].map(
        (field) => `LOCATE(:search, LOWER(notification.${field})) > 0`,
      );
      query.where('(' + conditions.join(' OR ') + ')', {
        search: search.trim().toLowerCase(),
      });
    }
    if (createdBy !== undefined) query.andWhere('notification.createdBy = :createdBy', { createdBy });
    const [data, totalItems] = await query
      .orderBy('notification.createdAt', 'DESC')
      .addOrderBy('notification.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data,
      meta: {
        totalItems,
        itemCount: data.length,
        itemsPerPage: limit,
        totalPages: Math.ceil(totalItems / limit),
        currentPage: page,
      },
    };
  }

  private validateTargetValue(
    targetType: NotificationTargetType,
    targetValue?: string | null,
  ): void {
    if (!Object.values(NotificationTargetType).includes(targetType))
      throw new BadRequestException('Invalid notification target.');
    if (targetType === NotificationTargetType.ROLE && !Object.values(UserRole).some((role) => role === targetValue))
      throw new BadRequestException('Select a valid recipient role.');
    if (targetType === NotificationTargetType.INDIVIDUAL && !isUUID(targetValue))
      throw new BadRequestException('Enter a valid recipient user ID.');
  }

  private async resolveRecipients(
    manager: EntityManager,
    targetType: NotificationTargetType,
    targetValue?: string | null,
  ): Promise<string[]> {
    const recipients = await manager.find(User, {
      select: { id: true },
      where: {
        status: UserStatus.ACTIVE,
        deletedAt: IsNull(),
        ...(targetType === NotificationTargetType.ROLE ? { role: targetValue as UserRole } : {}),
        ...(targetType === NotificationTargetType.INDIVIDUAL ? { id: targetValue! } : {}),
      },
    });
    if (targetType === NotificationTargetType.INDIVIDUAL && !recipients.length)
      throw new BadRequestException('Active recipient not found.');
    return recipients.map((recipient) => recipient.id);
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
