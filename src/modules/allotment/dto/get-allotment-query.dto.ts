import { AllotmentQuotaType, AllotmentStatus } from '@/modules/allotment/entities/allotment.gemini.entity';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class GetAllotmentsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by trial allotment status',
    example: true,
    type: Boolean,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isTrial?: boolean;

  @ApiPropertyOptional({
    description: 'Filter by allotment status',
    enum: AllotmentStatus,
    example: AllotmentStatus.ALLOTTED,
  })
  @IsOptional()
  @IsEnum(AllotmentStatus)
  status?: AllotmentStatus;

  @ApiPropertyOptional({
    description: 'Filter by college course ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  collegeCourseId?: string;

  @ApiPropertyOptional({ description: 'Programme ID' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ enum: AllotmentQuotaType })
  @IsOptional()
  @IsEnum(AllotmentQuotaType)
  quota?: AllotmentQuotaType;

  @ApiPropertyOptional({
    description: 'Maximum number of records to return',
    default: 50,
    minimum: 1,
    maximum: 1000,
    example: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit: number = 50;

  @ApiPropertyOptional({
    description: 'Number of records to skip',
    default: 0,
    minimum: 0,
    example: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset: number = 0;
}