// src/modules/section-staff/dto/update-section-staff.dto.ts
import { PartialType } from '@nestjs/swagger';
import { CreateSectionStaffDto } from './create-section-staff.dto';

export class UpdateSectionStaffDto extends PartialType(CreateSectionStaffDto) {}
