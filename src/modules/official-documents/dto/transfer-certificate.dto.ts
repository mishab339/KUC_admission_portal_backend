import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TcReason } from '@/modules/official-documents/entities/transfer-certificate.entity';
import {
  IsBoolean,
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
  @IsDateString()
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

export class RevokeTcDto {
  @IsString()
  @MaxLength(500)
  @ApiProperty({ maxLength: 500, example: 'Incorrect date of admission.' })
  revokedReason!: string;
}
