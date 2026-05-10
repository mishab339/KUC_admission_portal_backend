// import { BadRequestException, Injectable, Logger } from '@nestjs/common';
// import { InjectRepository } from '@nestjs/typeorm';
// import {
//   Notification,
//   NotificationTargetType,
// } from './entities/notification.entity';
// import { DataSource, Repository } from 'typeorm';
// import { NotificationUserMap } from './entities/notification-user-map.entity';
// import { CreateNotificationDto } from './dto/create-notification.dto';

// /**
//  * Minimal shape expected from your User entity / auth layer.
//  * Adjust to match your actual User entity fields.
//  */
// export interface UserRef {
//   id: string;
//   role: string; // e.g. 'student' | 'staff' | 'admin'
//   collegeId?: string;
//   sectionId?: string;
// }

// @Injectable()
// export class NotificationService {
//   private readonly logger = new Logger(NotificationService.name);

//   constructor(
//     @InjectRepository(Notification)
//     private readonly notificationRepo: Repository<Notification>,

//     @InjectRepository(NotificationUserMap)
//     private readonly userMapRepo: Repository<NotificationUserMap>,

//     private readonly dataSource: DataSource,
//   ) {}

//   // ─────────────────────────────────────────────────────────────
//   // CREATE
//   // ─────────────────────────────────────────────────

//   /**
//    * Create a notification and immediately push it to all target recipients
//    * over WebSocket.
//    */
// //   async create(
// //     dto: CreateNotificationDto,
// //     createdBy: string,
// //   ): Promise<Notification> {
// //     this.validateTargetValue(dto.targetType,dto.targetValue)
     
// //     const queryRunner = this.dataSource.createQueryRunner();
// //     await queryRunner.connect()
// //     await queryRunner.startTransaction();

// //     try {
// //         const notification = queryRunner.manager.create(Notification,{
// //             title:dto.title,
// //             description:dto.description,
// //             targetType:dto.targetType,
// //             targetValue:dto.targetValue ?? null,
// //             createdBy,
// //         })
// //         await queryRunner.manager.save(notification)

// //     } catch (error) {
        
// //     }

// //   }

//   private validateTargetValue(
//     targetType: NotificationTargetType,
//     targetValue?: string,
//   ): void {
//     const requiresValue = [
//       NotificationTargetType.COLLEGES,
//       NotificationTargetType.INDIVIDUAL,
//       NotificationTargetType.ROLE,
//       NotificationTargetType.SECTION,
//     ];

//     if (requiresValue.includes(targetType) && !targetValue) {
//       throw new BadRequestException(
//         `targetValue is required when targetType is "${targetType}"`,
//       );
//     }
//   }
// }
