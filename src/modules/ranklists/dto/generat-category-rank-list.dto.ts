import { IsArray, IsOptional, IsUUID } from 'class-validator';

export class GenerateRankListDto {
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  collegeCourseIds?: string[];
}