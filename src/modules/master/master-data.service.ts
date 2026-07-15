import { Injectable, NotFoundException } from '@nestjs/common';
import { CountryEntity } from './entities/countries.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, Repository } from 'typeorm';
import { StateEntity } from './entities/states.entity';

@Injectable()
export class MasterDataService {
  constructor(
    @InjectRepository(CountryEntity)
    private readonly countryRepo: Repository<CountryEntity>,
    @InjectRepository(StateEntity)
    private readonly stateRepo: Repository<StateEntity>,
  ) {}

  async getStateByCountry(countryId: string): Promise<StateEntity[]> {
    const result = await this.stateRepo.find({
      where: { countryId },
      select: ['id', 'stateName'],
      order: { stateName: 'ASC' },
    });
    if (!result) {
      throw new NotFoundException(
        `State with country id ${countryId} not found`,
      );
    }
    return result;
  }

  async getCountriesFiltered(searchTerm?: string): Promise<CountryEntity[]> {
    const result = await this.countryRepo.find({
      where: searchTerm ? { countryName: Like(`%${searchTerm}%`) } : {},
      select: ['id', 'countryName', 'nationalityName'],
      order: { countryName: 'ASC' },
      take: 15,
    });

    if (!result) {
      throw new NotFoundException('Not found');
    }

    return result;
  }
}
