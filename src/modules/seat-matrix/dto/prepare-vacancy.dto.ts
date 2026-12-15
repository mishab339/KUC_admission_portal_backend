import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDate,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export class PrepareVacancyDto {
  @ApiPropertyOptional({
    description:
      'Force regeneration of the vacancy matrix even if an existing draft or snapshot already exists',
    default: false,
    example: false,
  })
  @IsBoolean()
  @IsOptional()
  forceRegenerate?: boolean;

  @ApiPropertyOptional({
    description:
      'Apply de-reservation rules to convert unfilled reserved category seats into general/open category seats',
    default: false,
    example: false,
  })
  @IsBoolean()
  @IsOptional()
  applyDeReservation?: boolean;

  @ApiProperty({
    description:
      'Academic year for which the vacancy matrix should be prepared',
    example: '2026-2027',
  })
  @IsString()
  @Matches(/^\d{4}-\d{4}$/, {
    message: 'academicYear must be in YYYY-YY format (e.g., 2026-2027)',
  })
  academicYear!: string;
}
