import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, IsNull, Not } from 'typeorm';
import { ApplicantReservation } from '../entities/applicant-reservation.entity';
import { Religion } from '../entities/religion.entity';
import { ReservationCategory } from '../entities/reservation-category.entity';
import { Caste } from '../entities/caste.entity';
import { CategoryDto, CasteDto, ReligionDto, reservationCodes } from '../dto/reservation-master.dto';

@Injectable()
export class ReservationMasterService {
  constructor(private readonly dataSource: DataSource) {}

  async list() {
    const [religions, categories, castes] = await Promise.all([
      this.dataSource.manager.find(Religion, { order: { name: 'ASC' } }),
      this.dataSource.manager.find(ReservationCategory, { order: { name: 'ASC' } }),
      this.dataSource.manager.find(Caste, { order: { name: 'ASC' } }),
    ]);
    return { religions, categories, castes, reservationCodes };
  }

  private async checkReligion(manager: EntityManager, religionId: number | null, active: boolean) {
    if (religionId === null) return;
    const religion = await manager.findOne(Religion, {
      where: { id: religionId }, lock: { mode: 'pessimistic_read' },
    });
    if (!religion || (active && !religion.isActive))
      throw new BadRequestException('Choose an available religion');
  }

  private async checkUsage(manager: EntityManager, field: 'religionId' | 'categoryId' | 'casteId', id: number) {
    if (await manager.existsBy(ApplicantReservation, { [field]: id }))
      throw new ConflictException('This record is used by an application and cannot be changed');
  }

  saveReligion(dto: ReligionDto, id?: number) {
    return this.dataSource.transaction(async manager => {
      if (dto.name.length > 50) throw new BadRequestException('Religion name exceeds 50 characters');
      if (id !== undefined) {
        const existing = await manager.findOne(Religion, { where: { id }, lock: { mode: 'pessimistic_write' } });
        if (!existing) throw new NotFoundException('Religion not found');
        if (existing.code !== dto.code) throw new BadRequestException('Religion codes cannot be changed');
        await this.checkUsage(manager, 'religionId', id);
        const children = { religionId: id, isActive: true };
        if (!dto.isActive && (await manager.existsBy(ReservationCategory, children) || await manager.existsBy(Caste, children)))
          throw new ConflictException('Deactivate linked categories and castes first');
      }
      const other = { id: Not(id ?? 0) };
      if (await manager.existsBy(Religion, [{ ...other, code: dto.code }, { ...other, name: dto.name }]))
        throw new ConflictException('Religion name or code already exists');
      return manager.save(Religion, { ...dto, id });
    });
  }

  saveCategory(dto: CategoryDto, id?: number) {
    return this.dataSource.transaction(async manager => {
      if (dto.name.length > 100) throw new BadRequestException('Category name exceeds 100 characters');
      await this.checkReligion(manager, dto.religionId, dto.isActive);
      if (id !== undefined) {
        const existing = await manager.findOne(ReservationCategory, { where: { id }, lock: { mode: 'pessimistic_write' } });
        if (!existing) throw new NotFoundException('Category not found');
        if (existing.code !== dto.code) throw new BadRequestException('Category codes cannot be changed');
        await this.checkUsage(manager, 'categoryId', id);
        if (!dto.isActive && await manager.existsBy(Caste, { categoryId: id, isActive: true }))
          throw new ConflictException('Deactivate linked castes first');
        if (existing.religionId !== dto.religionId && await manager.existsBy(Caste, { categoryId: id }))
          throw new ConflictException('Reassign linked castes before changing the category religion');
      }
      const other = { id: Not(id ?? 0) };
      if (await manager.existsBy(ReservationCategory, [{ ...other, code: dto.code }, { ...other, name: dto.name }]))
        throw new ConflictException('Category name or code already exists');
      return manager.save(ReservationCategory, { ...dto, id, isLayerIndependent: !dto.code.startsWith('SEBC_') });
    });
  }

  saveCaste(dto: CasteDto, id?: number) {
    return this.dataSource.transaction(async manager => {
      await this.checkReligion(manager, dto.religionId, dto.isActive);
      const category = await manager.findOne(ReservationCategory, {
        where: { id: dto.categoryId }, lock: { mode: 'pessimistic_write' },
      });
      if (!category || (dto.isActive && !category.isActive))
        throw new BadRequestException('Choose an available category');
      if (category.religionId !== null && dto.religionId !== category.religionId)
        throw new BadRequestException('Caste religion must match the category');
      if (id !== undefined) {
        if (!await manager.existsBy(Caste, { id })) throw new NotFoundException('Caste not found');
        await this.checkUsage(manager, 'casteId', id);
      }
      const sameName = { id: Not(id ?? 0), name: dto.name, categoryId: dto.categoryId };
      const duplicates = dto.religionId === null ? sameName : [
        { ...sameName, religionId: IsNull() }, { ...sameName, religionId: dto.religionId },
      ];
      if (await manager.existsBy(Caste, duplicates))
        throw new ConflictException('This caste already exists for the selected category and religion');
      return manager.save(Caste, { ...dto, id });
    });
  }
}
