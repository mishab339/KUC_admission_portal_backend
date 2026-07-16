import { Injectable, NotFoundException } from '@nestjs/common';
// import { CountryEntity } from './entities/countries.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Like, Repository } from 'typeorm';
import { StateEntity } from './entities/states.entity';
import { DistrictEntity } from './entities/district.entity';

@Injectable()
export class MasterDataService {
  constructor(
    // @InjectRepository(CountryEntity)
    // private readonly countryRepo: Repository<CountryEntity>,
    @InjectRepository(StateEntity)
    private readonly stateRepo: Repository<StateEntity>,
    @InjectRepository(DistrictEntity)
    private readonly districtRepo:Repository<DistrictEntity>
  ) {}

  async getStatesFiltered(
    // countryId?: number,
    searchTerm?: string,
  ): Promise<StateEntity[]> {
    const whereCondition: FindOptionsWhere<StateEntity> = {};

    // if (countryId) {
    //   whereCondition.countryId = countryId;
    // }

    if (searchTerm) {
      whereCondition.stateName = Like(`%${searchTerm.trim()}%`);
    }

    const result = await this.stateRepo.find({
      where: whereCondition,
      select: ['id', 'stateName'],
      order: { stateName: 'ASC' },
    });
    if (!result) {
      throw new NotFoundException(
        `State not found`,
      );
    }
    return result;
  }

  // async getCountriesFiltered(searchTerm?: string): Promise<CountryEntity[]> {
  //   const result = await this.countryRepo.find({
  //     where: searchTerm ? { countryName: Like(`%${searchTerm}%`) } : {},
  //     select: ['id', 'countryName', 'nationalityName'],
  //     order: { countryName: 'ASC' },
  //     take: 15,
  //   });

  //   if (!result) {
  //     throw new NotFoundException('Not found');
  //   }

  //   return result;
  // }

  async getDistrictsFiltered(stateId?: number, searchTerm?: string): Promise<DistrictEntity[]> {
    const whereConditions: FindOptionsWhere<DistrictEntity> = {};

    if (stateId) {
      whereConditions.stateId = stateId;
    }

    if (searchTerm) {
      whereConditions.districtName = Like(`%${searchTerm.trim()}%`);
    }

    return await this.districtRepo.find({
      where: whereConditions,
      select: ['id', 'districtName', 'stateId'],
      order: { districtName: 'ASC' },
      take: 20,
    });
  }
}
