import { ApiProperty } from "@nestjs/swagger";

// Response DTOs for Swagger documentation
export class ExecuteAllotmentResponseDto {
  @ApiProperty({
    description: 'Total number of seats allotted',
    example: 150,
  })
  totalAllotted!: number;

  @ApiProperty({
    description: 'Round number for which allotment was executed',
    example: 1,
  })
  roundNumber!: number;
}