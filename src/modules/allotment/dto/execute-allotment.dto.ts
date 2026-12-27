import { ApiProperty } from "@nestjs/swagger";
import { IsString, Matches } from "class-validator";

export class ExecuteAllotmentDto {
  @ApiProperty({
    description:
      'Academic year for which the vacancy matrix should be prepared',
    example: '2026-2027',
  })
  @IsString()
  @Matches(/^\d{4}-\d{4}$/, {
    message: 'academicYear must be in YYYY-YYYY format (e.g., 2026-2027)',
  })
  academicYear!: string;
}