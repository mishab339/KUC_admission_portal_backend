import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsOptional, IsString, ValidateNested } from 'class-validator';
import { SingleOptionDto } from '@/modules/applicant-option/dto/save-opton.dto';

export class RequestOptionEditDto {
  @IsString()
  @IsOptional()
  reason?: string;
}

export class AdminReviewDto {
  @IsBoolean()
  approve!: boolean;

  @IsString()
  @IsOptional()
  rejectionReason?: string;
}
