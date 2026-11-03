import { CreateGlobalStatutoryQuotaDto, UpdateGlobalStatutoryQuotaDto } from '@/modules/seat-matrix/dto/create-global-statutory-quota.dto';
import { GlobalStatutoryQuota } from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import { GlobalStatutoryService } from '@/modules/seat-matrix/services/global-statutory-quota.service';
import { Controller, Post, Body, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch } from '@nestjs/common';

@Controller('global-statutory-quotas')
export class GlobalStatutoryQuotaController {
  constructor(
    private readonly quotaService: GlobalStatutoryService,
  ) {}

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
}