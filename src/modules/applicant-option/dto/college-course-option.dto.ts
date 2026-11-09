import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CourseCollegeOptionDto {
  @ApiProperty({ example: 'd3b07384-d113-40a4-a719-93822f022d41' })
  @IsUUID('4')
  courseId!: string;

  @ApiProperty({ example: 'c8f12c32-68b2-4809-9122-38d1a1005b99' })
  @IsUUID('4')
  collegeId!: string;
}