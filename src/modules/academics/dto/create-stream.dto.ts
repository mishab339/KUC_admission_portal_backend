import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Length } from 'class-validator';

export class CreateStreamDto {
  @ApiProperty({ example: 'Science', description: 'Name of the academic stream' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  streamName!: string;
}
