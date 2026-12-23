import { PartialType, PickType } from '@nestjs/swagger';
import { CreateSubjectDto } from '@/modules/academics/dto/create-subject.dto';

export class UpdateSubjectDto extends PartialType(
  PickType(CreateSubjectDto, ['subjectName'] as const),
) {}
