import { IsObject, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ValidateApplicantDto {
  @ApiProperty({
    example: {
      qualification: '12th',
      '12th_percentage': 75,
      '12th_subjects': ['Mathematics', 'Physics', 'Chemistry'],
      age: 18,
    },
    description: 'Applicant data for validation',
  })
  @IsObject()
  @IsNotEmpty()
  applicantData!: Record<string, any>;
}
