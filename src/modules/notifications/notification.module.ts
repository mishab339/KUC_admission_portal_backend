import { AuthModule } from '@/modules/auth/auth.module';
import { Module } from '@nestjs/common';
import { NotificationController } from '@/modules/notifications/notification.controller';
import { NotificationService } from '@/modules/notifications/notification.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from '@/modules/notifications/entities/notification.entity';
import { NotificationUserMap } from '@/modules/notifications/entities/notification-user-map.entity';
import { NotificationGateway } from '@/modules/notifications/notification.gateway';

@Module({
  imports: [
    TypeOrmModule.forFeature([Notification, NotificationUserMap]),
    AuthModule,
  ],
  controllers: [NotificationController],
  providers: [NotificationService,NotificationGateway],
  exports: [NotificationService],
})
export class NotificationModule {}
