import { ApiProperty } from "@nestjs/swagger";

export class ComparisonEntryDto {
  @ApiProperty({ description: 'Candidate application ID', example: 'app-uuid' })
  candidateId!: string;

  @ApiProperty({
    description: 'Trial allotment details',
    example: {
      collegeCourseId: 'course-uuid',
      quota: 'OPEN_MERIT',
      preferenceNumber: 2,
    },
    nullable: true,
  })
  trialAllotment!: { collegeCourseId: string; quota: string; preferenceNumber: number } | null;

  @ApiProperty({
    description: 'Production allotment details',
    example: {
      collegeCourseId: 'course-uuid2',
      quota: 'OPEN_MERIT',
      preferenceNumber: 1,
    },
    nullable: true,
  })
  productionAllotment!: { collegeCourseId: string; quota: string; preferenceNumber: number } | null;

  @ApiProperty({ description: 'Was candidate upgraded?', example: true })
  upgraded!: boolean;

  @ApiProperty({ description: 'Was candidate downgraded?', example: false })
  downgraded!: boolean;

  @ApiProperty({ description: 'Did allocation change?', example: true })
  allotmentChanged!: boolean;
}

export class ComparisonResponseDto {
  @ApiProperty({
    type: [ComparisonEntryDto],
    description: 'List of candidates with comparison',
  })
  data!: ComparisonEntryDto[];

  @ApiProperty({
    description: 'Total candidates compared',
    example: 225,
  })
  total!: number;

  @ApiProperty({
    description: 'Count of upgraded candidates',
    example: 25,
  })
  upgradedCount!: number;

  @ApiProperty({
    description: 'Count of downgraded candidates',
    example: 10,
  })
  downgradedCount!: number;

  @ApiProperty({
    description: 'Count of candidates with changed allocation',
    example: 35,
  })
  allotmentChangedCount!: number;
}