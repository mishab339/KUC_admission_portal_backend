import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { SeatMatrixService } from './seat-matrix.service';
import { CreateSeatMatrixDto } from './dto/create-seat-matrix.dto';
import { UpdateSeatMatrixDto } from './dto/update-seat-matrix.dto';

@Controller('seat-matrix')
export class SeatMatrixController {
  constructor(private readonly seatMatrixService: SeatMatrixService) {}

  @Post()
  create(@Body() createSeatMatrixDto: CreateSeatMatrixDto) {
    return this.seatMatrixService.create(createSeatMatrixDto);
  }

  @Get()
  findAll() {
    return this.seatMatrixService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.seatMatrixService.findOne(+id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateSeatMatrixDto: UpdateSeatMatrixDto) {
    return this.seatMatrixService.update(+id, updateSeatMatrixDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.seatMatrixService.remove(+id);
  }
}
