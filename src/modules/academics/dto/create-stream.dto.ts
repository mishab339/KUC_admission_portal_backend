import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, Matches, IsString, Length } from 'class-validator';

export class CreateStreamDto {
  @ApiProperty({ example: 'SCIENCE', description: 'Permanent unique code' })
  @IsString()
  @Matches(/^[A-Z][A-Z0-9_]{0,49}$/)
  code!: string;

  @ApiProperty({
    example: 'Science',
    description: 'Name of the academic stream',
  })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  streamName!: string;
}
