import { PartialType } from '@nestjs/swagger';
import { CreateAnnouncementDto } from './create-announcement.dto';

export class UpdateAnnouncementsDto extends PartialType(
  CreateAnnouncementDto,
) {}
