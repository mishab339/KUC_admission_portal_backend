import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateBoardDto {
  @ApiProperty({ example: 'Kerala Higher Secondary Board', description: 'Unique board name' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 150)
  name!: string;

  @ApiProperty({ example: 6, description: 'Total number of subjects under this board' })
  @IsInt()
  @Min(1)
  totalSubjects!: number;

  @ApiPropertyOptional({ example: 1200, description: 'Maximum marks (default 1200)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxMarks?: number;

  // @ApiPropertyOptional({ example: true, description: 'Whether board is active' })
  // @IsOptional()
  // @IsBoolean()
  // isActive?: boolean;
}
