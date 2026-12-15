import { DocumentType } from '@/modules/files/enums/file-category.enum';
import {
  DefectCategory,
  DefectItemStatus,
} from '@/modules/official-documents/entities/defect-memo.entity';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class CreateDefectItemDto {
  @IsEnum(DocumentType)
  documentType!: DocumentType;

  @IsEnum(DefectCategory)
  defectCategory!: DefectCategory;

  @IsString()
  @MaxLength(1000)
  staffNote!: string;
}

export class CreateDefectMemoDto {
  @IsUUID()
  applicationId!: string;

  @IsOptional()
  @IsUUID()
  allotmentId?: string;

  @IsDateString()
  dueDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  overallRemarks?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateDefectItemDto)
  items!: CreateDefectItemDto[];
}

export class RectifyDefectItemDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  applicantNote?: string;
}

export class ReviewDefectItemDto {
  @IsUUID()
  itemId!: string;

  @IsEnum(DefectItemStatus)
  decision!: DefectItemStatus.APPROVED | DefectItemStatus.REJECTED;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reviewNote?: string;
}

export class ReviewDefectMemoDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReviewDefectItemDto)
  items!: ReviewDefectItemDto[];

  @IsOptional()
  escalateToRejected?: boolean;
}
