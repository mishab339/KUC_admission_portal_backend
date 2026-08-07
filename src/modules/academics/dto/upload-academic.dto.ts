// src/modules/academic/dto/upload-ug-applicant-marks.dto.ts
import {
  IsEnum,
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsArray,
  ValidateNested,
  Min,
  ArrayNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ExamType, MarkGradeType } from '../entities/applicant-academic.entity';

export class SubjectMarkInputDto {
  /** References SectionSubject.id primary key */
  @IsNumber()
  subjectId!: number;

  @IsNumber()
  @Min(0)
  maxMarks!: number;

  @IsNumber()
  @Min(0)
  obtainedMarks!: number;
}

export class UploadUgApplicantAcademicDto {
  @IsEnum(ExamType)
  typeOfExamination!: ExamType;

  @IsString()
  registerNumber!: string;

  @IsString()
  passingMonthYear!: string; // e.g. "03/2024"

  @IsNumber()
  boardId!: number;

  @IsNumber()
  streamId!: number;

  @IsNumber()
  @Min(1)
  numberOfAppearance!: number;

  @IsEnum(MarkGradeType)
  markOrGrade!: MarkGradeType;

  @IsOptional()
  @IsBoolean()
  isArabic?: boolean;

  /** Total maximum marks provided directly by frontend */
  @IsNumber()
  @Min(1)
  totalMaxMark!: number;

  /** Total obtained marks provided directly by frontend */
  @IsNumber()
  @Min(0)
  totalObtainedMark!: number;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => SubjectMarkInputDto)
  subjectMarks!: SubjectMarkInputDto[];
}