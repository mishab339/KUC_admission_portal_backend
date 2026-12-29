import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsInt, IsOptional, Min } from 'class-validator';
import { CreateStreamDto } from './create-stream.dto';

export class CreateStreamAndAssignDto extends CreateStreamDto {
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
