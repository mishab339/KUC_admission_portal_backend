import { IsBoolean, IsOptional } from 'class-validator';

export class PrepareVacancyDto {
  @IsBoolean()
  @IsOptional()
  forceRegenerate?: boolean;

  @IsBoolean()
  @IsOptional()
  applyDeReservation?: boolean;
}