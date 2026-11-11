import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

import {
  AcademicLevel,
  ExamType,
  MarkGradeType,
} from '@/modules/academics/entities/applicant-academic.entity';
import { CreateSubjectMarkDto } from '@/modules/academics/dto/create-subject-mark.dto';

export class CreateApplicantAcademicDto {
  @IsEnum(AcademicLevel)
  levelType!: AcademicLevel;

  @IsEnum(ExamType)
  typeOfExamination!: ExamType;

  @IsString()
  @Length(1, 50)
  registerNumber!: string;

  @IsString()
  @Length(1, 20)
  passingMonthYear!: string;

  @IsInt()
  @Min(1)
  streamId!: number;

  @IsInt()
  @Min(1)
  boardId!: number;

  @IsInt()
  @Min(1)
  @Max(10)
  numberOfAppearance!: number;

  @IsEnum(MarkGradeType)
  markOrGrade!: MarkGradeType;

  @IsNumber()
  totalMaxMark!: number;

  @IsNumber()
  totalObtainedMark!: number;

  @IsNumber()
  percentage!: number;

  @IsBoolean()
  isArabic!: boolean;

  // @IsArray()
  // @ValidateNested({ each: true })
  // @Type(() => CreateSubjectMarkDto)
  // subjectMarks!: CreateSubjectMarkDto[];
}
