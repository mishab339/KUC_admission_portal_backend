// src/modules/flash-news/dto/bulk-update.dto.ts
import { IsArray, IsEnum, IsNotEmpty, ArrayMinSize } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { AnnouncementStatus } from '@/modules/announcements/enums/announcement-status.enum';

export class BulkUpdateStatusDto {
  @ApiProperty({
    example: ['uuid1', 'uuid2'],
    description: 'Array of news IDs',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsNotEmpty({ each: true })
  announcementIds!: string[];

  @ApiProperty({
    enum: AnnouncementStatus,
    example: AnnouncementStatus.PUBLISHED,
    description: 'Status to apply',
  })
  @IsEnum(AnnouncementStatus)
  @IsNotEmpty()
  status!: AnnouncementStatus;
}
