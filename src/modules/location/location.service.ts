import { Injectable, NotFoundException } from '@nestjs/common';
// import { CountryEntity } from '@/modules/location/entities/countries.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Like, Repository } from 'typeorm';
import { State } from '@/modules/location/entities/state.entity';
import { District } from '@/modules/location/entities/district.entity';

@Injectable()
export class LocationService {
  constructor(
    // @InjectRepository(CountryEntity)
    // private readonly countryRepo: Repository<CountryEntity>,
    @InjectRepository(State)
    private readonly stateRepo: Repository<State>,
    @InjectRepository(District)
    private readonly districtRepo: Repository<District>,
  ) {}

  async getStatesFiltered(
    // countryId?: number,
    searchTerm?: string,
  ): Promise<State[]> {
    const whereCondition: FindOptionsWhere<State> = { isActive: true };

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
      throw new NotFoundException(`State not found`);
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

  async getDistrictsFiltered(
    stateId?: number,
    searchTerm?: string,
  ): Promise<District[]> {
    const whereConditions: FindOptionsWhere<District> = { isActive: true };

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
      take: stateId ? undefined : 20,
    });
  }
}
