import { Caste } from '@/modules/reservation/entities/caste.entity';
import { Religion } from '@/modules/reservation/entities/religion.entity';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, IsNull, Repository } from 'typeorm';

@Injectable()
export class CasteService {
  constructor(
    @InjectRepository(Caste)
    private readonly casteRepository: Repository<Caste>,
    @InjectRepository(ReservationCategory)
    private readonly categoryRepo: Repository<ReservationCategory>,
    @InjectRepository(Religion)
    private readonly religionRepo: Repository<Religion>,
  ) {}

  async getReligions() {
    return this.religionRepo.find({
      where: { isActive: true },
      order: { id: 'ASC' },
    });
  }

  async getCategoriesByReligion(religionId?: number) {
    const where: FindOptionsWhere<ReservationCategory>[] = religionId
      ? [
          { religionId, isActive: true },
          { religionId: IsNull(), isActive: true }, // Shared categories like General/OEC, ST, EWS
        ]
      : [{ isActive: true }];

    return this.categoryRepo.find({
      where,
      order: { id: 'ASC' },
    });
  }

  async getCastes(categoryId: number, religionId?: number) {
    const category = await this.categoryRepo.findOneBy({ id: categoryId, isActive: true });
    if (!category || (religionId && category.religionId && religionId !== category.religionId)) return [];
    religionId = religionId ?? category.religionId ?? undefined;
    const whereCondition: FindOptionsWhere<Caste>[] = religionId
      ? [
          { categoryId, religionId, isActive: true },
          { categoryId, religionId: IsNull(), isActive: true }, // fallback for universal entries
        ]
      : [{ categoryId, isActive: true }];

    return this.casteRepository.find({
      where: whereCondition,
      order: { name: 'ASC' },
    });
  }
}
