import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  Matches,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateBoardDto {
  @ApiProperty({ example: 'KERALA_HSE', description: 'Permanent unique code' })
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]{0,49}$/)
  code!: string;

  @ApiProperty({
    example: 'Kerala Higher Secondary Board',
    description: 'Unique board name',
  })
  @IsString()
  @IsNotEmpty()
  @Length(2, 150)
  name!: string;

  @ApiProperty({
    example: 6,
    description: 'Total number of subjects under this board',
  })
  @IsInt()
  @Min(1)
  totalSubjects!: number;

  @ApiPropertyOptional({
    example: 1200,
    description: 'Maximum marks (default 1200)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxMarks?: number;

  @ApiPropertyOptional({
    default: true,
    description: 'Require Kannur University recognition at college admission',
  })
  @IsOptional()
  @IsBoolean()
  requiresRecognitionCertificate?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
