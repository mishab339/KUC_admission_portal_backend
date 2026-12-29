import {
  MaxLength,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class GenerateRankListDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  collegeCourseIds?: string[];
}

export class GenerateCategoryRankListDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
