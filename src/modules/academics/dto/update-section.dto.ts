import { PartialType, OmitType } from '@nestjs/swagger';
import { CreateSectionDto } from '@/modules/academics/dto/create-section.dto';

export class UpdateSectionDto extends PartialType(
  OmitType(CreateSectionDto, ['code'] as const),
) {}
