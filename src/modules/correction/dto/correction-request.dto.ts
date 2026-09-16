import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  CorrectionRequestCategory,
  CorrectionRequestStatus,
} from '../enums/correction-request.enum';

/**
 * DTO for creating a new correction request
 */
export class CreateCorrectionRequestDto {
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @Length(5, 255, { message: 'Subject must be at least 5 characters' })
  subject!: string;

  @IsEnum(CorrectionRequestCategory)
  @IsNotEmpty()
  category!: CorrectionRequestCategory;

  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(10, {
    message: 'Please describe the correction needed in at least 10 characters',
  })
  @MaxLength(5000)
  description!: string;
}

/**
 * DTO for adding a message to an existing ticket thread
 */
export class AddMessageDto {
  @IsString()
  @IsNotEmpty({ message: 'Message cannot be empty' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(5000)
  body!: string;
}

/**
 * Admin-only DTO: change request status with optional remarks
 */
export class AdminChangeStatusDto {
  @IsEnum(CorrectionRequestStatus)
  @IsNotEmpty()
  status!: CorrectionRequestStatus;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(5000)
  remarks?: string;
}

export class AdminReplyCorrectionRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'Message body cannot be empty' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(5000, { message: 'Message body cannot exceed 5000 characters' })
  body!: string;

  @IsOptional()
  @IsEnum(CorrectionRequestStatus, { message: 'Invalid status provided' })
  status?: CorrectionRequestStatus;
}