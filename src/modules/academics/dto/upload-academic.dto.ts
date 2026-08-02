// src/modules/academic/dto/upload-ug-applicant-marks.dto.ts
import {
  IsUUID,
  IsEnum,
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsArray,
  ValidateNested,
  Min,
  Max,
  ArrayNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ExamType, MarkGradeType } from '../entities/applicant-academic.entity';
// import { ExamType, MarkGradeType } from '../entities/applicant-academic-summary.entity';

/**
 * Individual Subject Mark Entry
 */
export class SubjectMarkInputDto {
  @IsNumber()
  boardStreamSectionSubjectId!: number;

  @IsNumber()
  @Min(0)
  maxMarks!: number;

  @IsNumber()
  @Min(0)
  obtainedMarks!: number;

  @IsOptional()
  @IsString()
  grade?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  graceMark?: number;
}

/**
 * UG Mark Upload DTO (Fixed specifically for 12th level)
 */
export class UploadUgApplicantAcademicDto {
  @IsEnum(ExamType)
  typeOfExamination!: ExamType;

  @IsString()
  registerNumber!: string;

  @IsString()
  passingMonthYear!: string; // e.g. "03/2024"

  @IsNumber()
  boardId!: number; // Added to easily fetch EducationBoard.maxMarks

  @IsNumber()
  boardStreamId!: number;

  @IsNumber()
  @Min(1)
  numberOfAppearance!: number;

  @IsEnum(MarkGradeType)
  markOrGrade!: MarkGradeType;

  @IsOptional()
  @IsBoolean()
  isArabic?: boolean;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => SubjectMarkInputDto)
  subjectMarks!: SubjectMarkInputDto[];
}
