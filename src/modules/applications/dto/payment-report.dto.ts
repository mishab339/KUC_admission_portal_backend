import { AdmissionPaymentStatus } from '@/modules/admission/entities/admission-payment.entity';
import { PickType } from '@nestjs/swagger';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApplicationPaymentStatus } from '../entities/application-payment.entity';
import { FeeCategory } from '../enum/fee-category.enum';

const paymentStates = [...Object.values(ApplicationPaymentStatus), 'NO_ORDER'];

export class PaymentReportDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 10 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  pageSize = 10;

  @ApiPropertyOptional({
    description: 'Application number, student, order or transaction ID',
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  search?: string;

  @ApiPropertyOptional({ enum: paymentStates })
  @IsOptional()
  @IsIn(paymentStates)
  status?: ApplicationPaymentStatus | 'NO_ORDER';

  @ApiPropertyOptional({ enum: FeeCategory })
  @IsOptional()
  @IsEnum(FeeCategory)
  feeCategory?: FeeCategory;

  @ApiPropertyOptional({ enum: ['paid', 'unpaid'] })
  @IsOptional()
  @IsIn(['paid', 'unpaid'])
  feeState?: 'paid' | 'unpaid';
}

export const admissionFeeStates = Object.values(AdmissionPaymentStatus);

export class AdmissionFeeReportDto extends PickType(PaymentReportDto, [
  'page',
  'pageSize',
  'search',
] as const) {
  @ApiPropertyOptional({ enum: [...admissionFeeStates] })
  @IsOptional()
  @IsIn(admissionFeeStates)
  status?: (typeof admissionFeeStates)[number];
}
