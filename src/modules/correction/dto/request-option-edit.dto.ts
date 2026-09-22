import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsOptional, IsString, ValidateNested } from 'class-validator';
import { SingleOptionDto } from '../../applicant-option/dto/save-opton.dto';

export class RequestOptionEditDto {
  @IsString()
  @IsOptional()
  reason?: string;

  //   @IsString()
  //   @IsNotEmpty()
  //   paymentTransactionId!: string; // Correction fee transaction reference
}

export class AdminReviewDto {
  @IsBoolean()
  approve!: boolean;

  @IsString()
  @IsOptional()
  rejectionReason?: string;
}
