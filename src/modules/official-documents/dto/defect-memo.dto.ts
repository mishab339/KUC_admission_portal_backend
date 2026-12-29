import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AdmissionClaim } from '@/modules/admission/dto/create-admission.dto';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import {
  DefectCategory,
  DefectItemStatus,
} from '@/modules/official-documents/entities/defect-memo.entity';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsBoolean,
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
  @ApiProperty({ enum: DocumentType })
  documentType!: DocumentType;

  @IsEnum(DefectCategory)
  @ApiProperty({ enum: DefectCategory })
  defectCategory!: DefectCategory;

  @IsString()
  @MaxLength(1000)
  @ApiProperty({ maxLength: 1000, example: 'Upload a legible certificate.' })
  staffNote!: string;
}

export class CreateDefectMemoDto {
  @IsOptional()
  @IsEnum(AdmissionClaim)
  @ApiPropertyOptional({ enum: AdmissionClaim, example: 'EWS' })
  claim?: AdmissionClaim;

  @IsUUID()
  @ApiProperty({
    format: 'uuid',
    example: '75ec810b-0447-4a87-b34f-bcdf6e735147',
  })
  applicationId!: string;

  @IsOptional()
  @IsUUID()
  @ApiPropertyOptional({
    format: 'uuid',
    example: '75ec810b-0447-4a87-b34f-bcdf6e735147',
  })
  allotmentId?: string;

  @IsDateString()
  @ApiProperty({ format: 'date-time', example: '2026-08-20T16:00:00+05:30' })
  dueDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ maxLength: 1000, example: 'Bring the originals.' })
  overallRemarks?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateDefectItemDto)
  @ApiProperty({ minItems: 1, type: [CreateDefectItemDto] })
  items!: CreateDefectItemDto[];
}

export class RectifyDefectItemDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({ maxLength: 500, example: 'Corrected copy attached.' })
  applicantNote?: string;
}

export class ReviewDefectItemDto {
  @IsUUID()
  @ApiProperty({
    format: 'uuid',
    example: '75ec810b-0447-4a87-b34f-bcdf6e735147',
  })
  itemId!: string;

  @IsIn([DefectItemStatus.APPROVED, DefectItemStatus.REJECTED])
  @ApiProperty({ enum: [DefectItemStatus.APPROVED, DefectItemStatus.REJECTED] })
  decision!: DefectItemStatus.APPROVED | DefectItemStatus.REJECTED;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({
    maxLength: 500,
    example: 'Verified against the original.',
  })
  reviewNote?: string;
}

export class ReviewDefectMemoDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReviewDefectItemDto)
  @ApiProperty({ minItems: 1, type: [ReviewDefectItemDto] })
  items!: ReviewDefectItemDto[];

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ example: false })
  escalateToRejected?: boolean;
}
