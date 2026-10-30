import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { AllotmentService } from '../services/allotment.service';
import { CreateAllotmentDto } from '../dto/create-allotment.dto';
import { UpdateAllotmentDto } from '../dto/update-allotment.dto';

@Controller('allotment')
export class AllotmentController {
  constructor(private readonly allotmentService: AllotmentService) {}

  @Post()
  create(@Body() createAllotmentDto: CreateAllotmentDto) {
    return this.allotmentService.create(createAllotmentDto);
  }

  @Get()
  findAll() {
    return this.allotmentService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.allotmentService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateAllotmentDto: UpdateAllotmentDto) {
    return this.allotmentService.update(+id, updateAllotmentDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.allotmentService.remove(+id);
  }
}
