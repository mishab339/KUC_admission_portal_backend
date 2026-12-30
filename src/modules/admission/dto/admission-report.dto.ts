import { Gender } from '@/modules/applicant/enum/applicant.enum';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  MaxLength,
  IsEnum,
  IsInt,
  IsOptional,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  AllotmentQuotaType,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';

export class ReportScopeDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Filter by college UUID within your access.',
  })
  @IsOptional()
  @IsUUID()
  collegeId?: string;
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Filter by course UUID.',
  })
  @IsOptional()
  @IsUUID()
  courseId?: string;
}
export enum AdmissionGrouping {
  COLLEGE = 'college',
  COURSE = 'course',
  COLLEGE_COURSE = 'collegeCourse',
}

export class AdmissionSummaryDto extends ReportScopeDto {
  @ApiPropertyOptional({
    enum: AdmissionGrouping,
    default: AdmissionGrouping.COLLEGE_COURSE,
  })
  @IsOptional()
  @IsEnum(AdmissionGrouping)
  groupBy: AdmissionGrouping = AdmissionGrouping.COLLEGE_COURSE;
}

export class ReportPageDto extends ReportScopeDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: 1000000,
    default: 1,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page = 1;
  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 200, default: 50 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize = 50;
}
export class AdmissionSummaryPageDto extends ReportPageDto {
  @ApiPropertyOptional({ enum: AdmissionGrouping })
  @IsOptional()
  @IsEnum(AdmissionGrouping)
  groupBy: AdmissionGrouping = AdmissionGrouping.COLLEGE_COURSE;
}

export class SeatReportDto extends ReportPageDto {
  @ApiPropertyOptional({ enum: AllotmentQuotaType })
  @IsOptional()
  @IsEnum(AllotmentQuotaType)
  quota?: AllotmentQuotaType;
}

export enum WithdrawalReportStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export class WithdrawalReportDto extends SeatReportDto {
  @ApiPropertyOptional({ enum: WithdrawalReportStatus })
  @IsOptional()
  @IsEnum(WithdrawalReportStatus)
  status?: WithdrawalReportStatus;
}

export class AllotmentReportDto extends SeatReportDto {
  @ApiPropertyOptional({
    enum: AllotmentStatus,
    description: 'Latest non-trial allotment status.',
  })
  @IsOptional()
  @IsEnum(AllotmentStatus)
  status?: AllotmentStatus;
}

export class StudentReportDto extends SeatReportDto {
  @ApiPropertyOptional({ enum: Gender })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({ description: 'Reported reservation category code' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  category?: string;
}
