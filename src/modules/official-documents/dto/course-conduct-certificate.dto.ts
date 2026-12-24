import {
  IsUUID,
  IsString,
  MaxLength,
  Matches,
  IsDateString,
} from 'class-validator';
export class RequestConductCertificateDto {
  @IsUUID() allotmentId!: string;
}
export class IssueConductCertificateDto {
  @IsString() @Matches(/\S/) @MaxLength(100) conductAndCharacter!: string;
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateOfLeaving!: string;
}
export class RevokeConductCertificateDto {
  @IsString() @Matches(/\S/) @MaxLength(500) revokedReason!: string;
}
