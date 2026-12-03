// dto/seat-matrix-query.dto.ts
import { IsEnum, IsOptional, IsString, IsUUID} from 'class-validator';
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import { ApiPropertyOptional } from '@nestjs/swagger';
// Ensure PaginationQueryDto is imported from its module and also uses @ApiPropertyOptional

export class SeatMatrixQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter seat matrices by academic year',
    example: '2026-2027',
  })
  @IsOptional()
  @IsString()
  academicYear?: string;

  @ApiPropertyOptional({
    description: 'Filter by current status of the seat matrix',
    enum: SeatMatrixStatus,
    example: Object.values(SeatMatrixStatus)[0],
  })
  @IsOptional()
  @IsEnum(SeatMatrixStatus)
  status?: SeatMatrixStatus;

  @ApiPropertyOptional({
    description: 'Filter by a specific college course UUID',
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  collegeCourseId?: string;

  @ApiPropertyOptional({
    description: 'Filter by a specific college UUID',
    format: 'uuid',
    example: '660e8400-e29b-41d4-a716-446655440111',
  })
  @IsOptional()
  @IsUUID()
  collegeId?: string;

  @ApiPropertyOptional({
    description: 'Free-text search term across course or college attributes',
    example: 'Computer Science',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Field name to sort results by',
    default: 'createdAt',
    example: 'createdAt',
  })
  @IsOptional()
  @IsString()
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({
    description: 'Sort direction',
    enum: ['ASC', 'DESC'],
    default: 'DESC',
    example: 'DESC',
  })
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