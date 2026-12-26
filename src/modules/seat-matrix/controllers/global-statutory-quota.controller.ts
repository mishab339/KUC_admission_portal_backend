import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  CreateGlobalStatutoryQuotaDto,
  UpdateGlobalStatutoryQuotaDto,
} from '@/modules/seat-matrix/dto/create-global-statutory-quota.dto';
import { FilterGlobalStatutoryQuotaDto } from '@/modules/seat-matrix/dto/filter-global-statutory-quota.dto';
import { GlobalStatutoryQuota } from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import {
  GlobalStatutoryService,
  PaginatedResult,
} from '@/modules/seat-matrix/services/global-statutory-quota.service';
import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Get,
  Query,
  Delete,
} from '@nestjs/common';

@Roles(UserRole.ADMIN)
@Controller('global-statutory-quotas')
export class GlobalStatutoryQuotaController {
  constructor(private readonly quotaService: GlobalStatutoryService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @Body() createDto: CreateGlobalStatutoryQuotaDto,
  ): Promise<GlobalStatutoryQuota> {
    return this.quotaService.create(createDto);
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateGlobalStatutoryQuotaDto,
  ): Promise<GlobalStatutoryQuota> {
    return this.quotaService.update(id, updateDto);
  }

  @Get()
  async findAll(
    @Query() filterDto: FilterGlobalStatutoryQuotaDto,
  ): Promise<PaginatedResult<GlobalStatutoryQuota>> {
    return this.quotaService.findAll(filterDto);
  }

  @Get(':id')
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<GlobalStatutoryQuota> {
    return this.quotaService.findOne(id);
  }

  /** Soft delete endpoint */
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async softDelete(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.quotaService.softDelete(id);
  }

  /** Restore soft-deleted entity endpoint */
  @Patch(':id/restore')
  async restore(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<GlobalStatutoryQuota> {
    return this.quotaService.restore(id);
  }

  /** Permanent hard delete endpoint */
  @Delete(':id/permanent')
  @HttpCode(HttpStatus.NO_CONTENT)
  async hardDelete(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.quotaService.hardDelete(id);
  }
}
