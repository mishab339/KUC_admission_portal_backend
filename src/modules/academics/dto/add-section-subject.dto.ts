// src/modules/academic/dto/add-section-subjects.dto.ts
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SectionSubjectItemDto {
  @IsInt()
  @IsNotEmpty()
  subjectId!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  totalMark?: number = 100;

  @IsOptional()
  @IsBoolean()
  isOptional?: boolean = false;
}

export class AddSectionSubjectsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SectionSubjectItemDto)
  subjects!: SectionSubjectItemDto[];
}