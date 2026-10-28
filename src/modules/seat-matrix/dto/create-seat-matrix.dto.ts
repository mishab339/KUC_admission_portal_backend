// Placeholder — will be expanded when SeatMatrixService generation logic is implemented.
export class CreateSeatMatrixDto {}

import { IsNotEmpty, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class GenerateSeatMatrixDto {
  @IsUUID()
  @IsNotEmpty()
  collegeCourseId!: string;

  @IsString()
  @IsOptional()
  academicYear?: string;

  // @Min(1)
  // @IsOptional()
  // overrideIntake?: number;
}
