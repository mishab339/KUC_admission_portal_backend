import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { NotificationTargetType } from '@/modules/notifications/entities/notification.entity';

export class CreateNotificationDto {
  @ApiProperty({
    example: 'Exam Notification',
    description: 'Title of the notification',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @ApiProperty({
    example: 'Semester exam will start from next Monday',
    description: 'Detailed notification description',
  })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({
    enum: NotificationTargetType,
    enumName: 'NotificationTargetType',
    example: NotificationTargetType.ALL,
    description: 'Target audience type for the notification',
  })
  @IsEnum(NotificationTargetType)
  targetType!: NotificationTargetType;

  @ApiPropertyOptional({
    example: 'computer_science',
    description:
      'Optional target value based on targetType (role, college, section, individual, etc.)',
  })
  @IsOptional()
  @IsString()
  targetValue?: string;
}

export class UpdateNotificationDto extends PartialType(CreateNotificationDto) {}
