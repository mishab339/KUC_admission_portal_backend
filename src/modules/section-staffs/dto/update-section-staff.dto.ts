// src/modules/section-staff/dto/update-section-staff.dto.ts
import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateSectionStaffDto } from '@/modules/section-staffs/dto/create-section-staff.dto';

export class UpdateSectionStaffDto extends PartialType(
  OmitType(CreateSectionStaffDto, ['email'] as const),
) {}
