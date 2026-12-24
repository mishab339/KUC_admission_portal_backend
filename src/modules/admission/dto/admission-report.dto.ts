import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { AllotmentStatus } from '@/modules/allotment/entities/allotment.gemini.entity';

export class ReportScopeDto {
  @IsOptional() @IsUUID() collegeId?: string;
  @IsOptional() @IsUUID() courseId?: string;
}
export class ReportPageDto extends ReportScopeDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(1000000) page = 1;
  @Type(() => Number) @IsInt() @Min(1) @Max(200) pageSize = 50;
}
export class AllotmentReportDto extends ReportPageDto {
  @IsOptional() @IsEnum(AllotmentStatus) status?: AllotmentStatus;
}
