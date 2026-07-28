import { IsString, IsNumber, IsArray, IsOptional } from 'class-validator';

export class SubjectMarkDto {
  @IsString()
  subject_name!: string;

  @IsNumber()
  marks_secured!: number;

  @IsNumber()
  max_marks!: number;
}

export class ApplicantEligibilityCheckDto {
  @IsString()
  board!: string; // e.g., 'HSE', 'CBSE', 'VHSE'

  @IsString()
  stream!: string; // e.g., 'Science', 'Commerce', 'Humanities'

  @IsString()
  category!: 'GENERAL' | 'OBC' | 'SC' | 'ST';

  @IsNumber()
  aggregate_percentage!: number;

  @IsArray()
  subjects_studied!: SubjectMarkDto[];

  @IsOptional()
  has_aptitude_test_passed?: boolean;
}
