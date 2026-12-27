import { Body, Controller, Get, Param, ParseIntPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { CategoryDto, CasteDto, ReligionDto } from '../dto/reservation-master.dto';
import { ReservationMasterService } from '../services/reservation-master.service';

@ApiTags('Reservation master')
@Controller('reservation-master/admin')
@Roles(UserRole.ADMIN)
export class ReservationAdminController {
  constructor(private readonly master: ReservationMasterService) {}

  @Get()
  list() {
    return this.master.list();
  }

  @Post('religions')
  createReligion(@Body() dto: ReligionDto) {
    return this.master.saveReligion(dto);
  }

  @Put('religions/:id')
  updateReligion(@Param('id', ParseIntPipe) id: number, @Body() dto: ReligionDto) {
    return this.master.saveReligion(dto, id);
  }

  @Post('categories')
  createCategory(@Body() dto: CategoryDto) {
    return this.master.saveCategory(dto);
  }

  @Put('categories/:id')
  updateCategory(@Param('id', ParseIntPipe) id: number, @Body() dto: CategoryDto) {
    return this.master.saveCategory(dto, id);
  }

  @Post('castes')
  createCaste(@Body() dto: CasteDto) {
    return this.master.saveCaste(dto);
  }

  @Put('castes/:id')
  updateCaste(@Param('id', ParseIntPipe) id: number, @Body() dto: CasteDto) {
    return this.master.saveCaste(dto, id);
  }
}
