import { Type } from 'class-transformer';
import {
  ApiProperty,
  ApiPropertyOptional,
  PartialType,
  PickType,
} from '@nestjs/swagger';
import {
  IsArray,
  ArrayMinSize,
  ArrayUnique,
  IsIn,
  IsUUID,
  ValidateNested,
  IsObject,
} from 'class-validator';
import { SubjectMarkInputDto } from '@/modules/academics/dto/upload-academic.dto';
import { SubmitApplicantProfileDto } from '@/modules/applicant/dto/submit-profile.dto';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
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
} from '@/modules/correction/enums/correction-request.enum';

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

export class AddMessageDto {
  @IsString()
  @IsNotEmpty({ message: 'Message cannot be empty' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(5000)
  body!: string;
}

class CorrectedSubjectMarkDto extends PickType(SubjectMarkInputDto, [
  'sectionSubjectId',
  'obtainedMarks',
] as const) {}

class CorrectedProfileDto extends PartialType(
  PickType(SubmitApplicantProfileDto, [
    'fullName',
    'dateOfBirth',
    'gender',
    'guardianName',
    'mobileNumber',
    'email',
    'landPhone',
    'houseName',
    'street',
    'place',
    'postOffice',
    'pincode',
    'taluk',
  ] as const),
) {}

export class ApplicationCorrectionDto {
  @ApiPropertyOptional({ type: [CorrectedSubjectMarkDto] })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((mark) => mark?.sectionSubjectId)
  @ValidateNested({ each: true })
  @Type(() => CorrectedSubjectMarkDto)
  subjectMarks?: CorrectedSubjectMarkDto[];

  @ApiPropertyOptional({ type: CorrectedProfileDto })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CorrectedProfileDto)
  profile?: CorrectedProfileDto;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Attachment on this correction request',
  })
  @IsOptional()
  @IsUUID()
  attachmentId?: string;

  @ApiPropertyOptional({
    enum: [
      DocumentType.PHOTO,
      DocumentType.SIGNATURE,
      DocumentType.CASTE_CERTIFICATE,
      DocumentType.INCOME_CERTIFICATE,
      DocumentType.NATIVITY_CERTIFICATE,
    ],
  })
  @IsOptional()
  @IsIn([
    DocumentType.PHOTO,
    DocumentType.SIGNATURE,
    DocumentType.CASTE_CERTIFICATE,
    DocumentType.INCOME_CERTIFICATE,
    DocumentType.NATIVITY_CERTIFICATE,
  ])
  documentType?: DocumentType;
}

export class AdminChangeStatusDto {
  @ApiPropertyOptional({
    type: ApplicationCorrectionDto,
    description: 'Required only when marking a reviewed request fixed',
  })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ApplicationCorrectionDto)
  correction?: ApplicationCorrectionDto;

  @ApiProperty({ enum: CorrectionRequestStatus })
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
