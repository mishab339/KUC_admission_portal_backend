import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches } from 'class-validator';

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
    description: 'Keep false. Vacancy preparation preserves reserved seats.',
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
    message: 'academicYear must be in YYYY-YYYY format (e.g., 2026-2027)',
  })
  academicYear!: string;
}
