import { IsInt, IsOptional, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';

export class GetBoardSectionsQueryDto {
  @ApiPropertyOptional({
    description: 'Optional academic stream ID to filter sections',
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  streamId?: number;
}