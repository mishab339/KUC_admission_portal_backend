import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsEnum } from 'class-validator';

export enum RecognitionDecision {
  VERIFIED = 'VERIFIED',
  MISSING = 'MISSING',
  INVALID = 'INVALID',
  NIOS = 'NIOS',
  KERALA_LITERACY_MISSION = 'KERALA_LITERACY_MISSION',
  STATE_CENTRAL_EQUIVALENT = 'STATE_CENTRAL_EQUIVALENT',
}

export class RecognitionReviewDto {
  @ApiProperty({ enum: RecognitionDecision })
  @IsEnum(RecognitionDecision)
  decision!: RecognitionDecision;
}

export class RecognitionDefectMemoDto {
  @ApiProperty({
    description: 'Deadline for submitting the recognition certificate',
  })
  @IsDateString()
  dueDate!: string;
}
