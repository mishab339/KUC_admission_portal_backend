import { ApiProperty } from "@nestjs/swagger";

export class QuotaBreakdownDto {
  @ApiProperty({ example: 'OPEN_MERIT' })
  quota!: string;

  @ApiProperty({ example: 100 })
  allottedCount!: number;

  @ApiProperty({ example: '66.67' })
  percentage!: string;
}

export class StatusBreakdownDto {
  @ApiProperty({ example: 'ALLOTTED' })
  status!: string;

  @ApiProperty({ example: 150 })
  count!: number;
}

export class AllotmentAnalysisResponseDto {
  @ApiProperty({
    description: 'Total eligible candidates for this round',
    example: 225,
  })
  totalEligibleCandidates!: number;

  @ApiProperty({
    description: 'Total seats allotted',
    example: 150,
  })
  totalAllotted!: number;

  @ApiProperty({
    description: 'Allotment percentage',
    example: 66.67,
  })
  allotmentPercentage!: number;

  @ApiProperty({
    type: [QuotaBreakdownDto],
    description: 'Breakdown of allotments by quota',
  })
  quotaWiseBreakdown!: QuotaBreakdownDto[];

  @ApiProperty({
    type: [StatusBreakdownDto],
    description: 'Breakdown of allotments by status',
  })
  statusWiseBreakdown!: StatusBreakdownDto[];
}