import {
  IsUUID,
  IsString,
  IsNotEmpty,
  IsDateString,
  IsEnum,
  IsEmail,
  Length,
  Matches,
} from 'class-validator';
import { Gender } from '@/modules/applicant/enum/applicant.enum';

export class CreateApplicantProfileDto {
  @IsUUID()
  applicationId!: string;

  @IsString()
  @IsNotEmpty()
  @Length(2, 150)
  fullName!: string;

  @IsDateString()
  dateOfBirth!: string;

  @IsEnum(Gender)
  gender!: Gender;

  @IsEmail()
  @Length(5, 150)
  email!: string;

  @Matches(/^[6-9]\d{9}$/, {
    message: 'Mobile number must be a valid 10-digit Indian mobile number.',
  })
  mobileNumber!: string;

  @Matches(/^\d{12}$/, {
    message: 'Aadhaar number must be exactly 12 digits.',
  })
  aadhaarNumber!: string;
}