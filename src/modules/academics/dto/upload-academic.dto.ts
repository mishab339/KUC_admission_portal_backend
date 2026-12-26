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
  IsInt,
  Matches,
  MaxLength,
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
  @IsInt()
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
  @IsInt()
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

  @ApiPropertyOptional({
    description:
      'Confirm a pass in the qualifying exam. SAY applicants use hasPassedSay instead.',
  })
  @ValidateIf(
    (record, value) => !record.isSayExamination || value !== undefined,
  )
  @Equals(true)
  hasPassedQualifyingExam?: boolean;

  @ApiProperty({ example: 'TCH24001234' })
  @MaxLength(50)
  @Matches(/\S/)
  @IsString()
  registerNumber!: string;

  @ApiProperty({ example: '03/2024', description: 'Passing month and year' })
  @IsString()
  @Matches(/^(0[1-9]|1[0-2])\/[1-9]\d{3}$/)
  passingMonthYear!: string;

  @ApiProperty({ example: 1, description: 'Education Board ID' })
  @IsInt()
  @Min(1)
  boardId!: number;

  @ApiProperty({
    example: 2,
    description: 'Academic Stream ID (BoardStream.streamId)',
  })
  @IsInt()
  @Min(1)
  streamId!: number;

  @ApiProperty({
    example: 1,
    description: 'Attempts needed to pass, excluding betterment exams',
  })
  @IsInt()
  @Min(1)
  numberOfAppearance!: number;

  @ApiProperty({
    enum: MarkGradeType,
    description:
      'For grade sheets enter the corresponding converted marks, not grade points.',
  })
  @Equals(MarkGradeType.MARK, {
    message: 'Convert grades to marks and select MARK',
  })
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
