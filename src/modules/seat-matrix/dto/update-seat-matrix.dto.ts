import { PartialType } from '@nestjs/swagger';
import { CreateSeatMatrixDto } from './create-seat-matrix.dto';

export class UpdateSeatMatrixDto extends PartialType(CreateSeatMatrixDto) {}
