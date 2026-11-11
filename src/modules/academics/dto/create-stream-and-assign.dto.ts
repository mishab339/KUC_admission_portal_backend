import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsInt, IsNotEmpty, IsOptional, IsString, Length, Min } from 'class-validator';

export class CreateStreamAndAssignDto {
  @ApiProperty({ example: 'Science', description: 'Name of the new academic stream' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  streamName!: string;

  @ApiPropertyOptional({
    example: [1, 2, 3],
    description: 'IDs of the education boards to assign this stream to',
    type: [Number],
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(1, { each: true })
  boardIds?: number[];
}
