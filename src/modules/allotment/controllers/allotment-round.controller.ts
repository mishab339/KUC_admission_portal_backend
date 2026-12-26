import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  CreateAllotmentRoundDto,
  UpdateAllotmentRoundDto,
} from '@/modules/allotment/dto/create-allotment-round.dto';
import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';
import { AllotmentRoundService } from '@/modules/allotment/services/allotment-round.service';
import { join, resolve } from 'path';
import {
  Controller,
  Get,
  Delete,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Patch,
  Body,
  Post,
} from '@nestjs/common';

@Roles(UserRole.ADMIN)
@Controller('allotment-rounds')
export class AllotmentRoundController {
  constructor(private readonly allotmentRoundService: AllotmentRoundService) {}

  /**
   * Creates a new allotment round.
   * Responds with 201 Created on success.
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createDto: CreateAllotmentRoundDto,
  ): Promise<AllotmentRound> {
    return this.allotmentRoundService.create(createDto);
  }

  @Get()
  async findAll(
    @Query('academicYear') academicYear?: string,
  ): Promise<AllotmentRound[]> {
    return this.allotmentRoundService.findAll(academicYear);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AllotmentRound> {
    return this.allotmentRoundService.findOne(id);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateAllotmentRoundDto,
  ): Promise<AllotmentRound> {  
    return this.allotmentRoundService.update(id, updateDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.allotmentRoundService.remove(id);
  }

  @Delete(':id/soft')
  async softRemove(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AllotmentRound> {
    return this.allotmentRoundService.softRemove(id);
  }

  @Patch(':id/restore')
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AllotmentRound> {
    return this.allotmentRoundService.restore(id);
  }
}
