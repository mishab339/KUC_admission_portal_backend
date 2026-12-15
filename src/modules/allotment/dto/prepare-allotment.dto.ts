import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, IsUUID, Matches } from 'class-validator';

export class PrepareAllotmentDataDto {
  @ApiProperty({
    description: 'Academic year in YYYY-YYYY format',
    example: '2026-2027',
  })
  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{4}-\d{4}$/, {
    message: 'Academic year must be in YYYY-YYYY format',
  })
  academicYear!: string;
}