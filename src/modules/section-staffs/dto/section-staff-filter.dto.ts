import {
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
  IsDateString,
  IsIn,
  IsBoolean,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SectionName } from '@/modules/section-staffs/enum/section-name.enum';
import { SectionStaffStatus } from '@/modules/section-staffs/enum/section-staff-status.enum';

export class SectionStaffFilterDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Page number',
    default: 1,
  })
  @IsOptional()
  @IsNumberString()
  page?: string = '1';

  @ApiPropertyOptional({
    example: 10,
    description: 'Items per page',
    default: 10,
  })
  @IsOptional()
  @IsNumberString()
  limit?: string = '10';

  @ApiPropertyOptional({
    example: 'john',
    description: 'Search by name, email, employee ID, or phone number',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    enum: SectionName,
    description: 'Filter by section',
  })
  @IsOptional()
  @IsEnum(SectionName)
  sectionName?: SectionName;

  @ApiPropertyOptional({
    example: 'Admission Officer',
    description: 'Filter by designation',
  })
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiPropertyOptional({
    example: 'Academic Department',
    description: 'Filter by department',
  })
  @IsOptional()
  @IsString()
  department?: string;

  @ApiPropertyOptional({
    example: '2025-01-01',
    description: 'Filter joining date from',
  })
  @IsOptional()
  @IsDateString()
  joinedFrom?: string;

  @ApiPropertyOptional({
    example: SectionStaffStatus.ACTIVE,
    description: 'Filter staff status',
  })
  @IsOptional()
  @IsEnum(SectionStaffStatus)
  status?: string;

  @ApiPropertyOptional({
    example: '2025-12-31',
    description: 'Filter joining date to',
  })
  @IsOptional()
  @IsDateString()
  joinedTo?: string;

  @ApiPropertyOptional({
    example: 'createdAt',
    description: 'Sort field',
  })
  @IsOptional()
  @IsIn(['staffName', 'email', 'createdAt', 'dateOfJoining', 'sectionName'])
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({
    example: 'DESC',
    enum: ['ASC', 'DESC'],
    description: 'Sort order',
  })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC' = 'DESC';
}
