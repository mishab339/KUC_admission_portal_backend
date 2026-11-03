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
} from 'class-validator';
import { NomineeScope } from '@/modules/nominee/entities/nominee.entity';
import { IsCollegeCodeExist } from '@/modules/nominee/decorator/is-college-code-exist.decorator';

export class CreateNomineeDto {
  @IsString()
  @IsNotEmpty()
  code!: string;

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

  @IsEnum(NomineeScope)
  scope!: NomineeScope;

  // Only require college codes if the scope is SPECIFIC_COLLEGES
  @ValidateIf((o) => o.scope === NomineeScope.SPECIFIC_COLLEGES)
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ message: 'eligibleCollegeCodes cannot be empty for SPECIFIC_COLLEGES scope' })
  @IsCollegeCodeExist({ message: 'Invalid college code(s) detected' })
  eligibleCollegeCodes?: string[];

  @IsInt()
  @Min(1)
  @IsOptional()
  seatsPerProgramme?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}