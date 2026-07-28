// dto/save-applicant-options.dto.ts
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsUUID,
  ArrayMinSize,
  ArrayMaxSize,
  ValidateNested,
  Min,
  Max,
} from 'class-validator';

export class OptionItemDto {
  @IsUUID()
  @IsNotEmpty()
  collegeCourseId!: string;

  @IsInt()
  @Min(1)
  @Max(20)
  priorityNumber!: number;
}

export class SaveApplicantOptionsDto {
  @IsUUID()
  @IsNotEmpty()
  applicationId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20) // Enforces the max 20 limit at the payload level
  @ValidateNested({ each: true })
  @Type(() => OptionItemDto)
  options!: OptionItemDto[];
}


// {
//   "applicationId": "d9b2b3b0-58be-439f-b0f3-8f64e1011322",
//   "options": [
//     {
//       "collegeCourseId": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
//       "priorityNumber": 1
//     },
//     {
//       "collegeCourseId": "e36fc348-18e4-44a6-80f0-c11516eef24a",
//       "priorityNumber": 2
//     }
//   ]
// }