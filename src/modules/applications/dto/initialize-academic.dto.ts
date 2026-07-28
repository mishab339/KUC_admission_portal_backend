import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class InitializeAcademicSummaryDto {
  @IsNotEmpty({ message: 'Register number is required.' })
  @IsString()
  @MaxLength(50, { message: 'Register number cannot exceed 50 characters.' })
  registerNumber!: string;
}