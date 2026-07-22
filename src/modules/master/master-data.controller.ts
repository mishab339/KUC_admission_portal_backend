import { Controller, Get, Query } from '@nestjs/common';
import { MasterDataService } from './master-data.service';

@Controller('master/data')
export class MasterDataController {
  constructor(private readonly masterService: MasterDataService) {}

  // @Get('countries')
  // async getCountries(@Query('search') search?: string) {
  //   return await this.masterService.getCountriesFiltered(search);
  // }

  @Get('states')
  async getStates(
    // @Query('countryId') countryId?: string,
    @Query('searchTerm') searchTerm?: string,
  ) {
    // const parsedCountryId = countryId ? parseInt(countryId, 10) : undefined;
    return await this.masterService.getStatesFiltered(
      // parsedCountryId,
      searchTerm,
    );
  }

  @Get('districts')
  async getDistricts(
    @Query('stateId') stateId?: string,
    @Query('search') search?: string,
  ) {
    const parsedStateId = stateId ? parseInt(stateId, 10) : undefined;
    return await this.masterService.getDistrictsFiltered(parsedStateId, search);
  }
  
}
