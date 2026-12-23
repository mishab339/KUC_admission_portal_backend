import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateBoardDto } from '@/modules/academics/dto/create-board.dto';

export class UpdateBoardDto extends PartialType(
  OmitType(CreateBoardDto, ['code'] as const),
) {}
