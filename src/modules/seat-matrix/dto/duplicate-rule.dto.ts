import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class DuplicateRuleDto {
  @ApiProperty({
    example: '2025-2026',
    description: 'The source academic year to clone rules from',
  })
  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{4}-\d{4}$/, {
    message: 'sourceYear must be in format YYYY-YYYY (e.g., 2025-2026)',
  })
  sourceYear!: string;

  @ApiProperty({
    example: '2026-2027',
    description: 'The target academic year to receive cloned rules',
  })
  @IsNotEmpty()
  @IsString()
  @Matches(/^\d{4}-\d{4}$/, {
    message: 'targetYear must be in format YYYY-YYYY (e.g., 2026-2027)',
  })
  targetYear!: string;
}
