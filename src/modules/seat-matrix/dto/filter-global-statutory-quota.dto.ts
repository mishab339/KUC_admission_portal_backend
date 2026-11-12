import { IsOptional, IsEnum, IsBoolean, IsString, IsInt, Min, Max } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';

export class FilterGlobalStatutoryQuotaDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(SeatQuotaCategory)
  quotaCategory?: SeatQuotaCategory;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  academicYear?: string;
}