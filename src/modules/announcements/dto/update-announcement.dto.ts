import { PartialType } from '@nestjs/swagger';
import { CreateAnnouncementDto } from '@/modules/announcements/dto/create-announcement.dto';

export class UpdateAnnouncementsDto extends PartialType(
  CreateAnnouncementDto,
) {}
