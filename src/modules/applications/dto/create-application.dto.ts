import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsBoolean,
  IsDateString,
} from 'class-validator';

import { ApplicationType } from '../enum/application-type.enum';
import { ApplicationStatus } from '../enum/application-status.enum';
import { ApplicationSteps } from '../enum/application-steps.enum';
import { FeeCategory } from '../enum/fee-category.enum';

export class CreateApplicationDto {
  @IsUUID()
  @IsNotEmpty()
  userId!: string;

  @IsEnum(ApplicationType)
  applicationType!: ApplicationType;

  @IsString()
  @IsNotEmpty()
  applicationNumber!: string;

  @IsEnum(FeeCategory)
  feeCategory!: FeeCategory;

  @IsOptional()
  @IsEnum(ApplicationStatus)
  status?: ApplicationStatus;

  @IsOptional()
  @IsEnum(ApplicationSteps)
  currentStep?: ApplicationSteps;

  @IsOptional()
  @IsBoolean()
  isLocked?: boolean;

  @IsOptional()
  @IsBoolean()
  isFrozen?: boolean;

  @IsOptional()
  @IsDateString()
  submittedAt?: Date;
}