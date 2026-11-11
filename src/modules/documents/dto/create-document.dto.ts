import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { Type } from 'class-transformer';
import { DocumentVerificationStatus } from '@/modules/documents/entities/docuemts.entity';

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

