import { Controller, Get, Query } from '@nestjs/common';
import { LocationService } from '@/modules/location/location.service';

@Controller('location')
export class LocationController {
  constructor(private readonly locationService: LocationService) {}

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
    return await this.locationService.getStatesFiltered(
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
    return await this.locationService.getDistrictsFiltered(parsedStateId, search);
  }
  
}
