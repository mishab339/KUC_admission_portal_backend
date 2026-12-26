import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  ArrayUnique,
  Equals,
  IsArray,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class CollegeSelectionDto {
  @ApiProperty({
    type: [String],
    description:
      'Application numbers from received printouts. For sports, use the merit order prepared by the Principal and Physical Education Department. Community order is calculated automatically.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/^\S+$/, { each: true })
  @MaxLength(50, { each: true })
  applicationNumbers!: string[];

  @ApiProperty({
    description: 'College selection record or signed merit list reference',
  })
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  selectionReference!: string;

  @ApiProperty({
    description:
      'Confirm printouts and quota evidence, including sports certificate review and notice-board publication for sports.',
  })
  @Equals(true)
  documentsChecked!: boolean;
}
