import { PartialType } from '@nestjs/swagger';
import { CreateSubjectDto } from '@/modules/academics/dto/create-subject.dto';

export class UpdateSubjectDto extends PartialType(CreateSubjectDto) {}
