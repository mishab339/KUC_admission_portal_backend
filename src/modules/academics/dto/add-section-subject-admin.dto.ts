import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SectionSubjectEntryDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isCompulsory?: boolean;
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  includeInQualifyingTotal?: boolean;
  @ApiProperty({
    example: 5,
    description: 'Subject ID to attach to this board section',
  })
  @IsInt()
  @IsNotEmpty()
  subjectId!: number;

  @ApiProperty({ example: 100 }) @IsInt() @Min(1) totalMark!: number;

  @ApiPropertyOptional({
    example: false,
    description:
      'Whether this subject is optional for the student (default false)',
  })
  @IsOptional()
  @IsBoolean()
  isOptional?: boolean;
}

export class AddSectionSubjectAdminDto {
  @ApiProperty({
    type: [SectionSubjectEntryDto],
    description: 'Subjects to attach to the board section',
    example: [
      { subjectId: 1, totalMark: 100 },
      { subjectId: 2, totalMark: 50, isOptional: true },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SectionSubjectEntryDto)
  subjects!: SectionSubjectEntryDto[];
}

export class UpdateSectionSubjectDto {
  @ApiPropertyOptional({ minimum: 1 })
  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Min(1)
  totalMark?: number;

  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isOptional?: boolean;

  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isCompulsory?: boolean;

  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  includeInQualifyingTotal?: boolean;
}
