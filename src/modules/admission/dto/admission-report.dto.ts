import { AdmissionType } from '../entities/admission.entity';
import { AdmissionPaymentStatus } from '../entities/admission-payment.entity';
import { Gender } from '@/modules/applicant/enum/applicant.enum';
import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsIn,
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

export class CollegeAdmittedListDto {
  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page = 1;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  collegeCourseId?: string;

  @ApiPropertyOptional({ enum: AdmissionType })
  @IsOptional()
  @IsEnum(AdmissionType)
  admissionType?: AdmissionType;

  @ApiPropertyOptional({ enum: [...Object.values(AdmissionPaymentStatus), 'MISSING'] })
  @IsOptional()
  @IsIn([...Object.values(AdmissionPaymentStatus), 'MISSING'])
  feeStatus?: AdmissionPaymentStatus | 'MISSING';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}

export class CollegeTransferListDto extends PickType(CollegeAdmittedListDto, [
  'page', 'collegeCourseId', 'search',
] as const) {}

export class CollegeCertificateListDto extends CollegeTransferListDto {
  @ApiPropertyOptional({ enum: ['regular', 'quota'] })
  @IsIn(['regular', 'quota'])
  scope: 'regular' | 'quota' = 'regular';

  @ApiPropertyOptional({ enum: ['TC', 'CC'] })
  @IsOptional()
  @IsIn(['TC', 'CC'])
  pending?: 'TC' | 'CC';
}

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

export class CollegeExitListDto extends CollegeTransferListDto {
  @ApiPropertyOptional({ enum: ['ALL', 'ADMISSION_CANCELLED', ...Object.values(WithdrawalReportStatus)] })
  @IsIn(['ALL', 'ADMISSION_CANCELLED', ...Object.values(WithdrawalReportStatus)])
  view = 'PENDING';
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
