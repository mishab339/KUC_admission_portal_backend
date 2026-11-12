import { Injectable } from '@nestjs/common';
import { CreateAllotmentDto } from '../dto/create-allotment.dto';
import { UpdateAllotmentDto } from '../dto/update-allotment.dto';

@Injectable()
export class AllotmentService {
  create(createAllotmentDto: CreateAllotmentDto) {
    return 'This action adds a new allotment';
  }

  findAll() {
    return `This action returns all allotment`;
  }

  findOne(id: number) {
    return `This action returns a #${id} allotment`;
  }

  update(id: number, updateAllotmentDto: UpdateAllotmentDto) {
    return `This action updates a #${id} allotment`;
  }

  remove(id: number) {
    return `This action removes a #${id} allotment`;
  }
}
