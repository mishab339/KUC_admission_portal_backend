import {
  IsEnum,
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsArray,
  ValidateNested,
  ValidateIf,
  Equals,
  Min,
  ArrayNotEmpty,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ExamType,
  MarkGradeType,
} from '@/modules/academics/entities/applicant-academic.entity';

export class SubjectMarkInputDto {
  /**
   * The SectionSubject.id — the admin-configured subject slot for this
   * board+section. Using this (not the master Subject.id) removes all
   * ambiguity and directly links the mark to the right section row.
   */
  @ApiProperty({
    example: 12,
    description: 'SectionSubject ID (board-section-subject mapping)',
  })
  @IsNumber()
  @Min(1)
  sectionSubjectId!: number;

  @ApiProperty({
    example: 185,
    description: 'Marks obtained by the student for this subject',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  obtainedMarks!: number;

  @ApiPropertyOptional({
    description: 'Optional consistency check against configured maximum',
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  maxMarks?: number;
}

export class UploadUgApplicantAcademicDto {
  @ApiProperty({ enum: ExamType })
  @IsEnum(ExamType)
  typeOfExamination!: ExamType;

  @ApiPropertyOptional({
    default: false,
    description: 'Passed +2 through the current year SAY examination',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isSayExamination?: boolean;

  @ApiPropertyOptional({
    description: 'Required confirmation of a passing SAY result',
  })
  @ValidateIf((record) => record.isSayExamination === true)
  @Equals(true)
  hasPassedSay?: boolean;

  @ApiProperty({ example: 'TCH24001234' })
  @IsString()
  registerNumber!: string;

  @ApiProperty({ example: '03/2024', description: 'Passing month and year' })
  @IsString()
  passingMonthYear!: string;

  @ApiProperty({ example: 1, description: 'Education Board ID' })
  @IsNumber()
  @Min(1)
  boardId!: number;

  @ApiProperty({
    example: 2,
    description: 'Academic Stream ID (BoardStream.streamId)',
  })
  @IsNumber()
  @Min(1)
  streamId!: number;

  @ApiProperty({
    example: 1,
    description: 'Number of attempts (1 = first attempt)',
  })
  @IsNumber()
  @Min(1)
  @Max(10)
  numberOfAppearance!: number;

  @ApiProperty({ enum: MarkGradeType })
  @IsEnum(MarkGradeType)
  markOrGrade!: MarkGradeType;

  @ApiPropertyOptional({
    example: false,
    description: 'Whether student studied Arabic as a subject',
  })
  @IsOptional()
  @IsBoolean()
  isArabic?: boolean;
  /**
   * Frontend-supplied total obtained marks — the student can see their
   * total as they enter subject marks.
   * Backend cross-validates this against the sum of individual obtainedMarks
   * and against the server-derived totalMaxMark.
   */

  @ApiProperty({
    example: 1050,
    description: 'Total marks obtained (cross-validated server-side)',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  totalObtainedMark!: number;

  @ApiProperty({
    example: 1050,
    description: 'Total Maximum mark (cross-validated server-side)',
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  totalMaxMark!: number;

  @ApiProperty({
    type: [SubjectMarkInputDto],
    description:
      'One entry per subject. Use SectionSubject.id as sectionSubjectId.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => SubjectMarkInputDto)
  subjectMarks!: SubjectMarkInputDto[];
}
