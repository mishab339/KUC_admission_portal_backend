import { Injectable } from '@nestjs/common';
import { CreateSeatMatrixDto } from './dto/create-seat-matrix.dto';
import { UpdateSeatMatrixDto } from './dto/update-seat-matrix.dto';

@Injectable()
export class SeatMatrixService {
  create(createSeatMatrixDto: CreateSeatMatrixDto) {
    return 'This action adds a new seatMatrix';
  }

  findAll() {
    return `This action returns all seatMatrix`;
  }

  findOne(id: number) {
    return `This action returns a #${id} seatMatrix`;
  }

  update(id: number, updateSeatMatrixDto: UpdateSeatMatrixDto) {
    return `This action updates a #${id} seatMatrix`;
  }

  remove(id: number) {
    return `This action removes a #${id} seatMatrix`;
  }
}
