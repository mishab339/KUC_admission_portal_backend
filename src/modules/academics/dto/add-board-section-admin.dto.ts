import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class BoardSectionEntryDto {
  @ApiProperty({
    example: 1,
    description: 'Master section ID to attach to this board',
  })
  @IsInt()
  @IsNotEmpty()
  sectionId!: number;

  // @ApiPropertyOptional({
  //   example: 3,
  //   description:
  //     'BoardStream ID — only required for stream-specific sections (e.g. Part 3 subjects that differ per stream). Leave empty for common sections that apply to all streams.',
  // })
  // @IsOptional()
  // @IsInt()
  // @Min(1)
  // boardStreamId?: number;

  @ApiPropertyOptional({
    example: 3,
    description:
      'Stream ID — only required for stream-specific sections (e.g. Part 3 subjects that differ per stream). Leave empty for common sections that apply to all streams.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  streamId?: number;

  @ApiPropertyOptional({
    example: 1,
    description: 'UI display order (default 1)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  displayOrder?: number;

  @ApiPropertyOptional({
    example: 1,
    description:
      'Minimum subjects a student must pick from this section (default 1)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  minSubject?: number;

  @ApiPropertyOptional({
    example: 3,
    description:
      'Maximum subjects a student may pick from this section (default 1)',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxSubject?: number;

  @ApiPropertyOptional({
    example: true,
    description: 'Whether this section is mandatory (default true)',
  })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional({
    example: false,
    description:
      'Whether the student can choose subjects from this section (default false)',
  })
  @IsOptional()
  @IsBoolean()
  isSelectable?: boolean;
}

export class AddBoardSectionAdminDto {
  @ApiProperty({
    type: [BoardSectionEntryDto],
    description:
      'List of sections to attach to the board. Common sections omit boardStreamId; stream-specific sections include it.',
    example: [
      { sectionId: 1, displayOrder: 1, minSubject: 1, maxSubject: 1 },
      {
        sectionId: 2,
        boardStreamId: 3,
        displayOrder: 2,
        minSubject: 1,
        maxSubject: 3,
        isSelectable: true,
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BoardSectionEntryDto)
  sections!: BoardSectionEntryDto[];
}

export class UpdateElectiveSectionLimitsDto {
  @ApiProperty({ example: 3 }) @IsInt() @Min(1) minSubject!: number;
  @ApiProperty({ example: 6 }) @IsInt() @Min(1) maxSubject!: number;
}
