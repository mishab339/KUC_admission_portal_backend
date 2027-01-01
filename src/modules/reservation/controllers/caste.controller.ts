import { GetCastesQueryDto } from '@/modules/reservation/dto/caste.dto';
import { CasteService } from '@/modules/reservation/services/caste.service';
import { Controller, Get, Query, ParseIntPipe } from '@nestjs/common';

@Controller('reservation-master')
export class ReservationMasterController {
  constructor(private readonly casteService: CasteService) {}

  // GET /reservation-master/religions
  @Get('religions')
  getReligions() {
    return this.casteService.getReligions();
  }

  // GET /reservation-master/categories?religionId=2
  @Get('categories')
  getCategories(
    @Query('religionId', new ParseIntPipe({ optional: true }))
    religionId?: number,
  ) {
    return this.casteService.getCategoriesByReligion(religionId);
  }

  // GET /reservation-master/castes?categoryId=1&religionId=2
  @Get('castes')
  getCastes(@Query() query: GetCastesQueryDto) {
    return this.casteService.getCastes(query.categoryId, query.religionId, query.districtId);
  }
}
