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
  allotmentId!: string;

  @IsEnum(TcReason)
  reason!: TcReason;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reasonDetails?: string;
}

export class IssueTcDto {
  @IsBoolean()
  duesCleared!: boolean;



  @IsOptional()
  @IsDateString()
  dateOfLeaving?: string;

  /**
   * Deprecated. Seat release requires approved withdrawal or cancellation.
   */
  @IsOptional()
  @IsBoolean()
  releaseSeat?: boolean;
}

export class RevokeTcDto {
  @IsString()
  @MaxLength(500)
  revokedReason!: string;
}
