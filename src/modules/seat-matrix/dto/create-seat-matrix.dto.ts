// Placeholder — will be expanded when SeatMatrixService generation logic is implemented.
import { PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateSeatMatrixDto {}

export class UpdateSeatMatrixDto extends PartialType(CreateSeatMatrixDto) {}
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
