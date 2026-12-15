import { ApiProperty } from "@nestjs/swagger";

export class PrepareAllotmentResponseDto {
  @ApiProperty({
    description: 'Number of vacancies prepared',
    example: 450,
  })
  vacanciesPrepared!: number;
}

export class ResetAllotmentResponseDto {
  @ApiProperty({
    description: 'Number of allotment records deleted',
    example: 150,
  })
  rowsAffected!: number;
}

class AllotmentStatsDto {
  @ApiProperty({ example: 'uuid' })
  roundId!: string;

  @ApiProperty({ example: 1 })
  roundNumber!: number;

  @ApiProperty({ example: 'TRIAL' })
  roundType!: string;

  @ApiProperty({ example: 'ALLOTMENT_PUBLISHED' })
  status!: string;

  @ApiProperty({ example: 225 })
  totalCandidates!: number;

  @ApiProperty({ example: 150 })
  totalAllotted!: number;

  @ApiProperty({ example: 66.67 })
  allottedPercentage!: number;

  @ApiProperty({
    description: 'Breakdown by quota type',
    example: {
      OPEN_MERIT: 100,
      SC: 20,
      ST: 15,
      SEBC_ETB: 15,
    },
  })
  byQuota!: { [key: string]: number };

  @ApiProperty({
    description: 'Breakdown by status',
    example: {
      ALLOTTED: 150,
      CANCELLED_NON_REPORTING: 0,
    },
  })
  byStatus!: { [key: string]: number };
}