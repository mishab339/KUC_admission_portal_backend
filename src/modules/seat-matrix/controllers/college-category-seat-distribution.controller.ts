import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  CreateCollegeCategorySeatDistributionDto,
  FilterCollegeCategorySeatDistributionDto,
  UpdateCollegeCategorySeatDistributionDto,
} from '@/modules/seat-matrix/dto/create-college-category-seat-distribution.dto';
import { CollegeCategorySeatDistribution } from '@/modules/seat-matrix/entities/college-category-seat-distribution.entity';
import {
  CollegeCategorySeatDistributionService,
  PaginatedDistributionResult,
} from '@/modules/seat-matrix/services/college-category-seat-distribution.service';
import {
  Controller,
  Post,
  HttpCode,
  HttpStatus,
  Body,
  Param,
  ParseUUIDPipe,
  Patch,
  Delete,
  Get,
  Query,
} from '@nestjs/common';

@Roles(UserRole.ADMIN)
@Controller('college-category-seat-distributions')
export class CollegeCategorySeatDistributionController {
  constructor(
    private readonly distributionService: CollegeCategorySeatDistributionService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createDto: CreateCollegeCategorySeatDistributionDto,
  ): Promise<CollegeCategorySeatDistribution> {
    return this.distributionService.create(createDto);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateCollegeCategorySeatDistributionDto,
  ): Promise<CollegeCategorySeatDistribution> {
    return this.distributionService.update(id, updateDto);
  }

  @Get()
  async findAll(
    @Query() filterDto: FilterCollegeCategorySeatDistributionDto,
  ): Promise<PaginatedDistributionResult> {
    return this.distributionService.findAll(filterDto);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CollegeCategorySeatDistribution> {
    return this.distributionService.findOne(id);
  }

  /** Soft Delete endpoint */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async softDelete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.distributionService.softDelete(id);
  }

  /** Restore endpoint */
  @Patch(':id/restore')
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CollegeCategorySeatDistribution> {
    return this.distributionService.restore(id);
  }

  /** Permanent Hard Delete endpoint */
  @Delete(':id/permanent')
  @HttpCode(HttpStatus.NO_CONTENT)
  async hardDelete(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.distributionService.hardDelete(id);
  }
}
