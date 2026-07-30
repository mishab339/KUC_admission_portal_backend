import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  Length,
  Matches,
  IsDateString,
  IsEnum,
  IsBoolean,
  IsInt,
  Min,
} from 'class-validator';
import { Gender } from '../enum/applicant.enum';

export enum Nationality {
  INDIAN = 'indian',
  OTHERS = 'others',
}

export class SubmitApplicantProfileDto {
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

  @IsOptional()
  @Matches(/^\d{10,15}$/, {
    message: 'Land phone must contain 10 to 15 digits.',
  })
  landPhone?: string;

  @Matches(/^\d{12}$/, {
    message: 'Aadhaar number must be exactly 12 digits.',
  })
  aadhaarNumber!: string;

  @IsOptional()
  @IsString()
  @Length(2, 150)
  fatherName?: string;

  @IsOptional()
  @IsString()
  @Length(2, 150)
  motherName?: string;

  @IsOptional()
  @IsBoolean()
  isKeralite?: boolean;

  @IsEnum(Nationality)
  nationality!: Nationality;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  houseName?: string;

  @IsOptional()
  @IsString()
  @Length(1, 200)
  street?: string;

  @IsOptional()
  @IsString()
  @Length(1, 150)
  place?: string;

  @IsOptional()
  @IsString()
  @Length(1, 150)
  postOffice?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  districtId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  stateId?: number;

  @IsOptional()
  @Matches(/^\d{6}$/, {
    message: 'Pincode must be exactly 6 digits.',
  })
  pincode?: number;

  @IsOptional()
  @IsString()
  @Length(2, 150)
  guardianName?: string;
}