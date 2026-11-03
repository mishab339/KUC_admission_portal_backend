import { CreateGlobalStatutoryQuotaDto, UpdateGlobalStatutoryQuotaDto } from '@/modules/seat-matrix/dto/create-global-statutory-quota.dto';
import { GlobalStatutoryQuota, QuotaValueType } from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import {
    BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';

@Injectable()
export class GlobalStatutoryService {
  constructor(
    @InjectRepository(GlobalStatutoryQuota)
    private readonly quotaRepository: Repository<GlobalStatutoryQuota>,
  ) {}

  async create(
    dto: CreateGlobalStatutoryQuotaDto,
  ): Promise<GlobalStatutoryQuota> {
    // Check for pre-existing unique quotaCategory
    const existingQuota = await this.quotaRepository.findOne({
      where: { quotaCategory: dto.quotaCategory },
    });

    if (existingQuota) {
      throw new ConflictException(
        `Quota for category '${dto.quotaCategory}' already exists.`,
      );
    }

    try {
      const quota = this.quotaRepository.create(dto);
      return await this.quotaRepository.save(quota);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as any).driverError?.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException(
          `Quota category '${dto.quotaCategory}' already exists.`,
        );
      }
      throw new InternalServerErrorException(
        'Failed to create statutory quota record',
      );
    }
  }

  async update(id: string, dto: UpdateGlobalStatutoryQuotaDto): Promise<GlobalStatutoryQuota> {
    const quota = await this.quotaRepository.findOne({ where: { id } });

    if (!quota) {
      throw new NotFoundException(`Global statutory quota with ID "${id}" not found.`);
    }

    // Check unique category constraint if quotaCategory is being modified
    if (dto.quotaCategory && dto.quotaCategory !== quota.quotaCategory) {
      const categoryExists = await this.quotaRepository.findOne({
        where: { quotaCategory: dto.quotaCategory },
      });
      if (categoryExists) {
        throw new ConflictException(
          `Quota for category '${dto.quotaCategory}' already exists.`,
        );
      }
    }

    // Validate percentage threshold against updated or target state
    const effectiveValueType = dto.valueType ?? quota.valueType;
    const effectiveValue = dto.value ?? quota.value;

    if (effectiveValueType === QuotaValueType.PERCENTAGE && effectiveValue > 100) {
      throw new BadRequestException('Percentage value cannot exceed 100');
    }

    try {
      const updatedQuota = this.quotaRepository.merge(quota, dto);
      return await this.quotaRepository.save(updatedQuota);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as any).driverError?.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException(`Quota category '${dto.quotaCategory}' already exists.`);
      }
      throw new InternalServerErrorException('Failed to update statutory quota record');
    }
  }
}
