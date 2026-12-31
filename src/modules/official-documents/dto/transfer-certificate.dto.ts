import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TcReason } from '@/modules/official-documents/entities/transfer-certificate.entity';
import {
  IsBoolean,
  IsInt,
  Min,
  Matches,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class RequestTcDto {
  @IsUUID()
  @ApiProperty({
    format: 'uuid',
    example: '75ec810b-0447-4a87-b34f-bcdf6e735147',
  })
  allotmentId!: string;

  @IsEnum(TcReason)
  @ApiProperty({ enum: TcReason, example: 'TRANSFER' })
  reason!: TcReason;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({ maxLength: 500, example: 'Changing college.' })
  reasonDetails?: string;
}

export class IssueTcDto {
  @IsBoolean()
  @ApiProperty({
    example: true,
    description: 'Must be true for approval or issuance.',
  })
  duesCleared!: boolean;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @ApiPropertyOptional({ format: 'date', example: '2026-08-20' })
  dateOfLeaving?: string;

  /**
   * Deprecated. Seat release requires approved withdrawal or cancellation.
   */
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({
    deprecated: true,
    description:
      'Omit this field. Seat release is handled by withdrawal or cancellation.',
  })
  releaseSeat?: boolean;
}

export class DuplicateTcDto {
  @ApiPropertyOptional({ minimum: 0, default: 0, description: 'Number of previous duplicates shown for this original, including revoked copies.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  expectedDuplicateCount?: number;
}

export class RevokeTcDto {
  @IsString()
  @MaxLength(500)
  @ApiProperty({ maxLength: 500, example: 'Incorrect date of admission.' })
  revokedReason!: string;
}
