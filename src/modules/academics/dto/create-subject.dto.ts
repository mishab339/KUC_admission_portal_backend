import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  ArrayUnique,
  Matches,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';

export class CreateSubjectDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @Matches(/^[A-Z][A-Z0-9_]{0,19}$/, { each: true })
  groupCodes?: string[];
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[A-Z][A-Z0-9_]{0,19}$/)
  equivalentCode?: string;
  @ApiProperty({ example: 'MATH' })
  @Matches(/^[A-Z][A-Z0-9_]{0,19}$/)
  subjectCode!: string;
  @ApiProperty({ example: 'Mathematics', description: 'Unique subject name' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  subjectName!: string;

  @ApiPropertyOptional({
    example: false,
    description: 'Whether this subject is a language subject',
  })
  @IsOptional()
  @IsBoolean()
  isLanguage?: boolean;
}
