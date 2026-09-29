import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { DocumentVerificationStatus } from '@/modules/applications/entities/applicant-document.entity';
import { Type } from 'class-transformer';

export class DocumentDetailDto {
  @IsString()
  @IsNotEmpty()
  documentId!: string;

  @IsString()
  @IsNotEmpty()
  mediaFileId!: string;

  @IsEnum(DocumentType)
  documentType!: DocumentType;

  @IsString()
  @IsNotEmpty()
  fileName!: string;

  @IsOptional()
  @IsString()
  originalFileName?: string;

  @IsOptional()
  @IsString()
  fileType?: string;

  @IsEnum(DocumentVerificationStatus)
  status!: DocumentVerificationStatus;
}

export class UploadPhotoSignatureResponseDto {
  @IsString()
  @IsNotEmpty()
  applicationId!: string;

  @ValidateNested()
  @Type(() => DocumentDetailDto)
  photo!: DocumentDetailDto;

  @ValidateNested()
  @Type(() => DocumentDetailDto)
  signature!: DocumentDetailDto;

  @IsString()
  @IsNotEmpty()
  message!: string;
}
