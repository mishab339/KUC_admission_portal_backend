// find-all-nominees.dto.ts
import { IsOptional, IsEnum, IsBoolean, IsInt, Min, IsString } from 'class-validator';
import { Type, Transform } from 'class-transformer';;
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';
import { NomineeScope } from '@/modules/nominee/entities/nominee.entity';

export class FilterNomineesDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(NomineeScope)
  scope?: NomineeScope;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  search?: string; // Filters by code or name
}