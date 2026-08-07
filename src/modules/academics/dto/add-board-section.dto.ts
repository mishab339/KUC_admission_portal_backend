// src/modules/academic/dto/add-board-sections.dto.ts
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

export class BoardSectionItemDto {
  @IsInt()
  @IsNotEmpty()
  sectionId!: number;

  @IsOptional()
  @IsInt()
  boardStreamId?: number; // Optional; required for Part 3 or stream-specific sections

  @IsOptional()
  @IsInt()
  @Min(1)
  displayOrder?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(0)
  minSubject?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxSubject?: number = 1;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean = true;

  @IsOptional()
  @IsBoolean()
  isSelectable?: boolean = false;
}

export class AddBoardSectionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BoardSectionItemDto)
  sections!: BoardSectionItemDto[];
}