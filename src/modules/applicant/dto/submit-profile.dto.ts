import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  Matches,
  IsDateString,
  IsEnum,
  IsBoolean,
  IsInt,
  Min,
  MaxLength,
} from 'class-validator';
import { Gender } from '@/modules/applicant/enum/applicant.enum';

export enum Nationality {
  INDIAN = 'indian',
  OTHERS = 'others',
}

export class SubmitApplicantProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  fullName!: string;

  @IsDateString()
  dateOfBirth!: string;

  @IsEnum(Gender)
  gender!: Gender;

  @IsEmail()
  email!: string;

  @Matches(/^[6-9]\d{9}$/, {
    message: 'Mobile number must be a valid 10-digit Indian mobile number.',
  })
  mobileNumber!: string;

  @IsOptional()
  @Matches(/^\d{10,15}$/, {
    message: 'Land phone must contain 10 to 15 digits.',
  })
  landPhone?: string;

  @IsBoolean()
  isKeralite!: boolean;

  @IsEnum(Nationality)
  nationality!: Nationality;

  @IsString()
  @MaxLength(200)
  houseName!: string;

  @IsString()
  @MaxLength(200)
  street!: string;

  @IsString()
  @MaxLength(150)
  place!: string;

  @IsString()
  @MaxLength(150)
  postOffice!: string;

  @IsString()
  @MaxLength(150)
  taluk!: string;

  @IsInt()
  @Min(1)
  districtId!: number;

  @IsInt()
  @Min(1)
  stateId!: number;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'Pincode must be exactly 6 digits.',
  })
  pincode!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  guardianName?: string;
}
