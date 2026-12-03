import {
  IsEnum,
  IsString,
  IsOptional,
  IsArray,
  IsInt,
  Min,
  IsBoolean,
  IsNotEmpty,
  ValidateIf,
  ArrayNotEmpty,
  IsNumber,
} from 'class-validator';
import {
  NomineeScope,
  ValueType,
} from '@/modules/nominee/entities/nominee.entity';
import { IsCollegeCodeExist } from '@/modules/nominee/decorator/is-college-code-exist.decorator';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import { NomineeQuotaCode } from '@/modules/nominee/enum/nominee.enum';

export class CreateNomineeDto {
  @IsEnum(SeatQuotaCategory)
  @IsNotEmpty()
  code!: NomineeQuotaCode;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  sponsoringAuthority!: string;

  @IsString()
  @IsNotEmpty()
  documentRequired!: string;

  // @IsEnum(NomineeScope)
  // @IsOptional()
  // scope?: NomineeScope = NomineeScope.ALL_COLLEGES;

  // // Only require college codes if the scope is SPECIFIC_COLLEGES
  // @ValidateIf((o) => o.scope === NomineeScope.SPECIFIC_COLLEGES)
  // @IsArray()
  // @IsString({ each: true })
  // @ArrayNotEmpty({
  //   message: 'eligibleCollegeCodes cannot be empty for SPECIFIC_COLLEGES scope',
  // })
  // @IsCollegeCodeExist()
  // eligibleCollegeCodes?: string[];

  @IsEnum(ValueType)
  @IsOptional()
  valueType?: ValueType = ValueType.FIXED;

  @IsNumber()
  @Min(1)
  @IsOptional()
  seatsCount?: number = 1;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
