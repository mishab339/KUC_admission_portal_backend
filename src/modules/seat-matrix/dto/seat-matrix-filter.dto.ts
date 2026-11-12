// dto/seat-matrix-query.dto.ts
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';

export class SeatMatrixQueryDto extends PaginationQueryDto {

  @IsOptional()
  @IsString()
  admissionYear?: string;

  @IsOptional()
  @IsEnum(SeatMatrixStatus)
  status?: SeatMatrixStatus;

  @IsOptional()
  @IsUUID()
  collegeCourseId?: string;

  @IsOptional()
  @IsUUID()
  collegeId?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  sortBy?: string = 'createdAt';

  @IsOptional()
  @IsEnum(['ASC', 'DESC'])
  sortOrder?: 'ASC' | 'DESC' = 'DESC';
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}