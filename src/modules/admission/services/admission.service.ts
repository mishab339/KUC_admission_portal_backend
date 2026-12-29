import { CreateAdmissionDto } from '@/modules/admission/dto/create-admission.dto';
import { UpdateAdmissionDto } from '@/modules/admission/dto/update-admission.dto';
import { Injectable } from '@nestjs/common';

@Injectable()
export class AdmissionService {
  create(createAdmissionDto: CreateAdmissionDto) {
    return 'This action adds a new admission';
  }

  findAll() {
    return `This action returns all admission`;
  }

  findOne(id: number) {
    return `This action returns a #${id} admission`;
  }

  update(id: number, updateAdmissionDto: UpdateAdmissionDto) {
    return `This action updates a #${id} admission`;
  }

  remove(id: number) {
    return `This action removes a #${id} admission`;
  }
}
