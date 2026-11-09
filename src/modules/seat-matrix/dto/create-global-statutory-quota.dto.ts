import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsString,
  IsArray,
  MaxLength,
  Min,
  Max,
  ValidateIf,
  Matches,
} from 'class-validator';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import { QuotaValueType } from '../entities/global-statutory-quota.entity';
import { PartialType } from '@nestjs/swagger';

export class CreateGlobalStatutoryQuotaDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsEnum(SeatQuotaCategory)
  @IsNotEmpty()
  quotaCategory!: SeatQuotaCategory;

  @IsEnum(QuotaValueType)
  @IsNotEmpty()
  valueType!: QuotaValueType;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsNotEmpty()
  @Min(0)
  @ValidateIf(
    (o: CreateGlobalStatutoryQuotaDto) =>
      o.valueType === QuotaValueType.PERCENTAGE,
  )
  @Max(100, { message: 'Percentage value cannot exceed 100' })
  value!: number;

  @IsOptional()
  @IsArray()
  @IsEnum(CollegeCategory, { each: true })
  applicableCollegeCategories?: CollegeCategory[] | null;

  // @IsOptional()
  // @IsBoolean()
  // isSupernumerary?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{4}$/, {
    message: 'academicYear must follow the format YYYY-YYYY (e.g., 2025-2026)',
  })
  academicYear?: string;
}

export class UpdateGlobalStatutoryQuotaDto extends PartialType(
  CreateGlobalStatutoryQuotaDto,
) {}
