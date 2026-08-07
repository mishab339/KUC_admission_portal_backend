// src/modules/academic/dto/add-streams-to-board.dto.ts
import { IsArray, IsInt, IsNotEmpty, ArrayMinSize } from 'class-validator';

export class AddStreamsToBoardDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one stream ID is required' })
  @IsInt({ each: true, message: 'Each stream ID must be an integer' })
  @IsNotEmpty()
  streamIds!: number[];
}