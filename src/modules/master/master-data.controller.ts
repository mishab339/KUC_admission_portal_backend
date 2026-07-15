import { Controller, Get, Query } from '@nestjs/common';
import { MasterDataService } from './master-data.service';

@Controller('master/data')
export class MasterDataController {
  constructor(private readonly masterService: MasterDataService) {}

  @Get('countries')
  async getCountries(@Query('search') search?: string) {
    return await this.masterService.getCountriesFiltered(search);
  }
}
