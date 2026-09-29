import {
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
} from 'class-validator';
import { AnnouncementPriority } from '@/modules/announcements/enums/announcement-priority.enum';
import { AnnouncementStatus } from '@/modules/announcements/enums/announcement-status.enum';
import { AnnouncementAudience } from '@/modules/announcements/enums/announcement-audience.enum';
import { Transform } from 'class-transformer';

export class CreateAnnouncementDto {
  @ApiProperty({
    example: 'UG admission 2024 - 25 open now',
    description: 'Announcement title',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title!: string;

  @ApiProperty({
    example: 'Application are open new for UG programs',
    description: 'Full Announcement content',
  })
  @IsString()
  @IsNotEmpty()
  content!: string;

  @ApiPropertyOptional({
    example: 'Application open for UG program',
    description: 'Short summery (Auto-generated if not provided)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  excerpt?: string;

  @ApiPropertyOptional({
    enum: AnnouncementPriority,
    example: AnnouncementPriority.MEDIUM,
    description: 'Announcement priority level',
    default: AnnouncementPriority.LOW,
  })
  @IsOptional()
  @IsEnum(AnnouncementPriority)
  priority?: AnnouncementPriority;

  @ApiPropertyOptional({
    enum: AnnouncementStatus,
    example: AnnouncementStatus.PUBLISHED,
    description: 'Announcement status',
    default: AnnouncementStatus.DRAFT,
  })
  @IsOptional()
  @IsEnum(AnnouncementStatus)
  status?: AnnouncementStatus;

  @ApiPropertyOptional({
    enum: AnnouncementAudience,
    example: AnnouncementAudience.STUDENTS,
    description: 'Announcement Audience',
    default: AnnouncementAudience.ALL,
  })
  @IsOptional()
  @IsEnum(AnnouncementAudience)
  targetAudience?: AnnouncementAudience;

  @ApiPropertyOptional({
    example: [
      'https://example.com/admission-form',
      'https://example.com/brochure',
    ],
    description: 'Array of website links',
  })
  @IsOptional()
  @IsArray()
  @IsUrl({}, { each: true })
  websiteLinks?: string[];

  @ApiPropertyOptional({
    example: 'https://example.com/featured-image.jpg',
    description: 'Featured image URL',
  })
  @Transform(({ value }) =>
    value === null || value === '' || value === 'null' ? undefined : value,
  )
  @IsOptional()
  @IsUrl()
  featuredImage?: string;

  @ApiPropertyOptional({
    example: ['ug', 'admission', '2024'],
    description: 'Tags for categorization',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({
    example: true,
    description: 'Pin to top of list',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isPinned?: boolean;

  @ApiPropertyOptional({
    example: 'true',
    description: 'show in scrolling marquee',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  isMarquee?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'Show as popup on login',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isPopup?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'Send push notification',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  sendNotification?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'Send email notification',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  sendEmail?: boolean;

  @ApiPropertyOptional({
    example: '2024-06-01T10:00:00Z',
    description: 'published date and time',
  })
  @IsOptional()
  @IsDateString()
  publishedAt?: string | null;

  @ApiPropertyOptional({
    example: '2024-06-01T10:00:00Z',
    description: 'Schedule auto-publish at this time',
  })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @ApiPropertyOptional({
    example: '2024-08-31T23:59:59Z',
    description: 'Expire and archive after this time',
  })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  // @ApiPropertyOptional({
  //   example: 'uuid-of-course',
  //   description: 'Related course ID',
  // })
  // @IsOptional()
  // @IsString()
  // relatedCourseId?: string;

  // @ApiPropertyOptional({
  //   example: 'uuid-of-department',
  //   description: 'Related department ID',
  // })
  // @IsOptional()
  // @IsString()
  // relatedDepartmentId?: string;

  @ApiPropertyOptional({
    example: 'Dr. John Doe',
    description: 'Contact person name',
  })
  @IsOptional()
  @IsString()
  contactPerson?: string;

  @ApiPropertyOptional({
    example: 'contact@university.edu',
    description: 'Contact email',
  })
  @IsOptional()
  @IsString()
  contactEmail?: string;

  @ApiPropertyOptional({
    example: '0484-1234567',
    description: 'Contact phone',
  })
  @IsOptional()
  @IsString()
  contactPhone?: string;

  @ApiPropertyOptional({ description: 'Additional metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
