import {
  CreateGlobalStatutoryQuotaDto,
  UpdateGlobalStatutoryQuotaDto,
} from '@/modules/seat-matrix/dto/create-global-statutory-quota.dto';
import { FilterGlobalStatutoryQuotaDto } from '@/modules/seat-matrix/dto/filter-global-statutory-quota.dto';
import {
  GlobalStatutoryQuota,
  QuotaValueType,
} from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Like, QueryFailedError, Repository } from 'typeorm';

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class GlobalStatutoryService {
  constructor(
    @InjectRepository(GlobalStatutoryQuota)
    private readonly quotaRepository: Repository<GlobalStatutoryQuota>,
  ) {}

  private validateValue(type: QuotaValueType, value: number) {
    if (!Number.isFinite(value) || value < 0 ||
        (type === QuotaValueType.PERCENTAGE ? value > 100 : !Number.isInteger(value)))
      throw new BadRequestException('Enter a percentage from 0 to 100 or a whole number of seats');
  }

  async create(
    dto: CreateGlobalStatutoryQuotaDto,
  ): Promise<GlobalStatutoryQuota> {
    this.validateValue(dto.valueType, dto.value);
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
    } catch (error: any) {
      if (
        error instanceof QueryFailedError &&
        error.driverError?.code === 'ER_DUP_ENTRY'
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

  async update(
    id: string,
    dto: UpdateGlobalStatutoryQuotaDto,
  ): Promise<GlobalStatutoryQuota> {
    const quota = await this.quotaRepository.findOne({ where: { id } });

    if (!quota) {
      throw new NotFoundException(
        `Global statutory quota with ID "${id}" not found.`,
      );
    }

    this.validateValue(dto.valueType ?? quota.valueType, dto.value === undefined ? Number(quota.value) : dto.value);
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

    if (
      effectiveValueType === QuotaValueType.PERCENTAGE &&
      effectiveValue > 100
    ) {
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
        throw new ConflictException(
          `Quota category '${dto.quotaCategory}' already exists.`,
        );
      }
      throw new InternalServerErrorException(
        'Failed to update statutory quota record',
      );
    }
  }

  async findAll(
    filterDto: FilterGlobalStatutoryQuotaDto,
  ): Promise<PaginatedResult<GlobalStatutoryQuota>> {
    const {
      page = 1,
      limit = 10,
      search,
      quotaCategory,
      isActive,
    } = filterDto;
    const skip = (page - 1) * limit;

    const whereCondition: FindOptionsWhere<GlobalStatutoryQuota> = {};

    if (quotaCategory) {
      whereCondition.quotaCategory = quotaCategory;
    }

    if (isActive !== undefined) {
      whereCondition.isActive = isActive;
    }

    if (search) {
      whereCondition.name = Like(`%${search.trim()}%`);
    }

    const [data, total] = await this.quotaRepository.findAndCount({
      where: whereCondition,
      order: { createdAt: 'DESC' },
      skip,
      take: limit,
    });

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<GlobalStatutoryQuota> {
    const quota = await this.quotaRepository.findOne({ where: { id } });

    if (!quota) {
      throw new NotFoundException(
        `Global statutory quota with ID "${id}" not found.`,
      );
    }

    return quota;
  }

  /** Soft Delete: Sets deletedAt timestamp */
  async softDelete(id: string): Promise<void> {
    const result = await this.quotaRepository.softDelete(id);

    if (result.affected === 0) {
      throw new NotFoundException(
        `Global statutory quota with ID "${id}" not found.`,
      );
    }
  }

  /** Restore: Clears deletedAt timestamp */
  async restore(id: string): Promise<GlobalStatutoryQuota> {
    const result = await this.quotaRepository.restore(id);

    if (result.affected === 0) {
      throw new NotFoundException(
        `Soft-deleted global statutory quota with ID "${id}" not found.`,
      );
    }

    // Return restored entity
    return this.findOne(id);
  }

  /** Hard Delete: Permanently removes row from database */
  async hardDelete(id: string): Promise<void> {
    // Search including soft-deleted records
    const quota = await this.quotaRepository.findOne({
      where: { id },
      withDeleted: true,
    });

    if (!quota) {
      throw new NotFoundException(
        `Global statutory quota with ID "${id}" not found.`,
      );
    }

    await this.quotaRepository.remove(quota);
  }
}
