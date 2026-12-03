import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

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
}