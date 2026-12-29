import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
} from 'class-validator';

export class CreateSectionDto {
  @ApiProperty({
    example: 'Part 1 - Languages',
    description: 'Unique section name',
  })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  sectionName!: string;

  @ApiProperty({
    example: 'ELECTIVE',
    description:
      'Permanent code. Use ELECTIVE or ELECTIVE_ followed by a group name for electives.',
  })
  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Z][A-Z0-9_]{0,49}$/)
  code!: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'Display order for UI sorting',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  displayOrder?: number;

  @ApiPropertyOptional({
    example: true,
    description: 'Whether section is active',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
