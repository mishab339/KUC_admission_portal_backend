import {
  IsArray,
  IsInt,
  IsNotEmpty,
  Max,
  Min,
  ArrayMinSize,
  ArrayMaxSize,
  ValidateNested,
  IsNumber,
  IsOptional,
  IsObject,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SingleOptionDto {
  @ApiProperty({
    description: 'ID of the target college course mapping',
    example: 104,
  })
  @IsString()
  @IsNotEmpty()
  collegeCourseId!: string;

  @ApiProperty({
    description: 'Priority rank assigned by student (1 to 20)',
    example: 1,
    minimum: 1,
    maximum: 20,
  })
  @IsInt()
  @Min(1, { message: 'Priority number must be at least 1' })
  @Max(20, { message: 'Priority number cannot exceed 20' })
  priorityNumber!: number;

  @ApiPropertyOptional({
    description: 'Calculated index mark for this college course option',
    example: 850.50,
  })
  @IsOptional()
  @IsNumber({}, { message: 'Index mark must be a valid number' })
  indexMark?: number;

  // @ApiPropertyOptional({
  //   description: 'Detailed components and rule engine breakdown for index mark',
  //   example: {
  //     baseMark: 800,
  //     totalBonus: 50,
  //     totalWeightage: 10,
  //     totalDeduction: 0,
  //     breakdown: {
  //       appliedBonusRules: [{ ruleName: 'NSS Certificate Bonus', marks: 50 }],
  //       appliedWeightageRules: [],
  //       appliedDeductionRules: [],
  //     },
  //   },
  // })
  // @IsOptional()
  // @IsObject({ message: 'Index mark breakdown must be a valid JSON object' })
  // indexMarkBreakdown?: Record<string, any>;
}

export class UploadApplicantOptionsDto {
  @ApiProperty({
    type: [SingleOptionDto],
    description: 'Array of ranked course preferences (Minimum 1, Maximum 20)',
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'You must select at least 1 option.' })
  @ArrayMaxSize(20, { message: 'You can select a maximum of 20 options.' })
  @ValidateNested({ each: true })
  @Type(() => SingleOptionDto)
  options!: SingleOptionDto[];
}