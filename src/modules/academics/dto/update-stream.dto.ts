import { PartialType } from '@nestjs/swagger';
import { CreateStreamDto } from '@/modules/academics/dto/create-stream.dto';

export class UpdateStreamDto extends PartialType(CreateStreamDto) {}
