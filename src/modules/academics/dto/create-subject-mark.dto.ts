import {
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Min,
} from 'class-validator';

export class CreateSubjectMarkDto {
  @IsNumber()
  @Min(1)
  boardStreamSectionSubjectId!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  maxMarks!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  obtainedMarks!: number;

  @IsOptional()
  @IsString()
  @Length(1, 5)
  grade?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  graceMark?: number;
}