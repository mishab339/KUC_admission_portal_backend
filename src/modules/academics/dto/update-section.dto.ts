import { PartialType } from '@nestjs/swagger';
import { CreateSectionDto } from '@/modules/academics/dto/create-section.dto';

export class UpdateSectionDto extends PartialType(CreateSectionDto) {}
