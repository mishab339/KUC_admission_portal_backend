import { PartialType } from '@nestjs/swagger';
import { CreateBoardDto } from '@/modules/academics/dto/create-board.dto';

export class UpdateBoardDto extends PartialType(CreateBoardDto) {}
