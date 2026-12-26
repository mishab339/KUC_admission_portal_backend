import { ApiProperty } from '@nestjs/swagger';
import {
  IsUUID,
  IsString,
  MaxLength,
  Matches,
  IsDateString,
} from 'class-validator';
export class RequestConductCertificateDto {
  @ApiProperty({
    format: 'uuid',
    example: '75ec810b-0447-4a87-b34f-bcdf6e735147',
  })
  @IsUUID()
  allotmentId!: string;
}
export class IssueConductCertificateDto {
  @ApiProperty({
    maxLength: 100,
    example: 'Good',
    description: 'Enter the actual assessment for the CC.',
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  conductAndCharacter!: string;
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @ApiProperty({ format: 'date', example: '2026-08-20' })
  dateOfLeaving!: string;
}
export class RevokeConductCertificateDto {
  @ApiProperty({ maxLength: 500, example: 'Incorrect date of admission.' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  revokedReason!: string;
}
