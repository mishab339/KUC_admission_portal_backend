import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateSectionDto {
  @ApiProperty({ example: 'Part 1 - Languages', description: 'Unique section name' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  sectionName!: string;

  @ApiProperty({ example: 'PART_1', description: 'Unique short code for the section' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 50)
  sectionCode!: string;

  @ApiPropertyOptional({ example: 1, description: 'Display order for UI sorting' })
  @IsOptional()
  @IsInt()
  @Min(1)
  displayOrder?: number;

  @ApiPropertyOptional({ example: true, description: 'Whether section is active' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
