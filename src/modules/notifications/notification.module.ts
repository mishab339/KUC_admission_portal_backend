import { Module } from '@nestjs/common';
import { NotificationController } from '@/modules/notifications/notification.controller';
import { NotificationService } from '@/modules/notifications/notification.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Notification } from '@/modules/notifications/entities/notification.entity';
import { NotificationUserMap } from '@/modules/notifications/entities/notification-user-map.entity';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { StringValue } from 'ms';
import { NotificationGateway } from '@/modules/notifications/notification.gateway';

@Module({
  imports: [
    TypeOrmModule.forFeature([Notification, NotificationUserMap]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: config.get<string>('JWT_EXPIRES_IN', '7d') as StringValue,
        },
      }),
    }),
  ],
  controllers: [NotificationController],
  providers: [NotificationService,NotificationGateway],
  exports: [NotificationService],
})
export class NotificationModule {}
