import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { CollegeTypeService } from '@/modules/colleges/services/college-type.service';
import { CreateCollegeTypeDto, UpdateCollegeTypeDto } from '@/modules/colleges/dto/college-type.dto';



@Controller('college-types')
export class CollegeTypeController {
  constructor(
    private readonly collegeTypeService: CollegeTypeService,
  ) {}

  @Post()
  create(@Body() createDto: CreateCollegeTypeDto) {
    return this.collegeTypeService.create(createDto);
  }

  @Get()
  findAll() {
    return this.collegeTypeService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.collegeTypeService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateCollegeTypeDto,
  ) {
    return this.collegeTypeService.update(id, updateDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.collegeTypeService.remove(id);
  }
}