import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export class CreateSubjectDto {
  @ApiProperty({ example: 'Mathematics', description: 'Unique subject name' })
  @IsString()
  @IsNotEmpty()
  @Length(2, 100)
  subjectName!: string;

  @ApiPropertyOptional({ example: false, description: 'Whether this subject is a language subject' })
  @IsOptional()
  @IsBoolean()
  isLanguage?: boolean;
}
