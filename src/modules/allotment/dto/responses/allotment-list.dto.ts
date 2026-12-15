import { ApiProperty } from "@nestjs/swagger";

export class AllotmentDataDto {
  @ApiProperty({
    description: 'Unique identifier for allotment',
    example: 'uuid',
  })
  id!: string;

  @ApiProperty({
    description: 'Application identifier',
    example: 'app-uuid',
  })
  applicationId!: string;

  @ApiProperty({
    description: 'College course identifier',
    example: 'course-uuid',
  })
  collegeCourseId!: string;

  @ApiProperty({
    description: 'Preference/priority number at which seat was allotted',
    example: 1,
  })
  allottedPreferenceNumber!: number;

  @ApiProperty({
    description: 'Quota type (OPEN_MERIT, SC, ST, etc.)',
    example: 'OPEN_MERIT',
  })
  allottedQuota!: string;

  @ApiProperty({
    description: 'Current status of allotment',
    example: 'ALLOTTED',
  })
  status!: string;

  @ApiProperty({
    description: 'Candidate index marks (normalized)',
    example: '78.50',
  })
  indexMark!: string;

  @ApiProperty({
    description: 'General rank of candidate',
    example: 45,
  })
  generalRank!: number;

  @ApiProperty({
    description: 'Is this a trial allotment?',
    example: false,
  })
  isTrial!: boolean;

  @ApiProperty({
    description: 'Timestamp of allotment',
    example: '2026-12-10T10:30:00Z',
  })
  createdAt!: Date;
}

export class AllotmentsListResponseDto {
  @ApiProperty({
    type: [AllotmentDataDto],
    description: 'List of allotment records',
  })
  data!: AllotmentDataDto[];

  @ApiProperty({
    description: 'Total number of records',
    example: 450,
  })
  total!: number;

  @ApiProperty({
    description: 'Current page',
    example: 1,
  })
  page!: number;

  @ApiProperty({
    description: 'Last page number',
    example: 9,
  })
  lastPage!: number;
}
