import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsOptional, IsString, Length, ValidateNested } from 'class-validator';
import { SingleOptionDto } from '@/modules/applicant-option/dto/save-opton.dto';
import { ApiProperty } from '@nestjs/swagger';

export class CreateOptionEditRequestDto {
  @ApiProperty({
    example: 'I need to change my second preference — the college code I selected was wrong.',
    minLength: 10,
    maxLength: 2000,
  })
  @IsString()
  @Length(10, 2000)
  reason!: string;
}

export class AdminReviewDto {
  @ApiProperty({ description: 'Allow the student to edit preferences' })
  @IsBoolean()
  approve!: boolean;

  @IsString()
  @ApiProperty({ required: false, maxLength: 255 })
  @IsOptional()
  @Length(1, 255)
  rejectionReason?: string;
}
