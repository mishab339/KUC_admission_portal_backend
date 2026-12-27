import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import {
  CreateCollegeCategorySeatDistributionDto,
  FilterCollegeCategorySeatDistributionDto,
  UpdateCollegeCategorySeatDistributionDto,
} from '@/modules/seat-matrix/dto/create-college-category-seat-distribution.dto';
import { CollegeCategorySeatDistribution } from '@/modules/seat-matrix/entities/college-category-seat-distribution.entity';
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Like, Not, QueryFailedError, Repository } from 'typeorm';

export interface PaginatedDistributionResult {
  data: CollegeCategorySeatDistribution[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export class CollegeCategorySeatDistributionService {
  constructor(
    @InjectRepository(CollegeCategorySeatDistribution)
    private readonly distributionRepository: Repository<CollegeCategorySeatDistribution>,
  ) {}

  async create(
    dto: CreateCollegeCategorySeatDistributionDto,
  ): Promise<CollegeCategorySeatDistribution> {
    const communityCategory =
      dto.communityCategory ?? CollegeCommunityCategory.NOT_APPLICABLE;
    // 1. Check composite unique constraint before DB call
    const existing = await this.distributionRepository.findOne({
      where: {
        collegeCategory: dto.collegeCategory,
        communityCategory,
        academicYear: dto.academicYear,
      },
    });

    if (existing) {
      throw new ConflictException(
        `Distribution rule for '${dto.collegeCategory}' + '${communityCategory}' for academic year '${dto.academicYear}' already exists.`,
      );
    }

    this.validatePercentageSum(dto);
    try {
      const entity = this.distributionRepository.create({
        ...dto,
        communityCategory,
        academicYear: dto.academicYear,
      });

      return await this.distributionRepository.save(entity);
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as any).driverError?.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException(
          'A seat distribution rule with these unique parameters already exists.',
        );
      }
      throw new InternalServerErrorException(
        'Failed to create college category seat distribution rule.',
      );
    }
  }

  async update(
    id: string,
    dto: UpdateCollegeCategorySeatDistributionDto,
  ): Promise<CollegeCategorySeatDistribution> {
    const existingEntity = await this.distributionRepository.findOne({
      where: { id },
    });

    if (!existingEntity) {
      throw new NotFoundException(
        `College category seat distribution with ID "${id}" not found.`,
      );
    }

    const targetCollegeCategory =
      dto.collegeCategory ?? existingEntity.collegeCategory;
    const targetCommunityCategory =
      dto.communityCategory ?? existingEntity.communityCategory;
    const targetAcademicYear = dto.academicYear ?? existingEntity.academicYear;

    if (
      dto.collegeCategory !== undefined ||
      dto.communityCategory !== undefined ||
      dto.academicYear !== undefined
    ) {
      const duplicateExists = await this.distributionRepository.findOne({
        where: {
          collegeCategory: targetCollegeCategory,
          communityCategory: targetCommunityCategory,
          academicYear: targetAcademicYear,
          id: Not(id), // Exclude current record
        },
      });

      if (duplicateExists) {
        throw new ConflictException(
          `Distribution rule for '${targetCollegeCategory}' + '${targetCommunityCategory}' for academic year '${targetAcademicYear}' already exists.`,
        );
      }
    }
    this.validatePercentageSum({ ...existingEntity, ...dto });

    try {
      const updatedEntity = this.distributionRepository.merge(
        existingEntity,
        dto,
      );
      return await this.distributionRepository.save(updatedEntity);
    } catch (error: any) {
      if (
        error instanceof QueryFailedError &&
        (error as any).driverError?.code === 'ER_DUP_ENTRY'
      ) {
        throw new ConflictException(
          'A seat distribution rule with these unique parameters already exists.',
        );
      }
      throw new InternalServerErrorException(
        'Failed to update college category seat distribution rule.',
      );
    }
  }

  async findAll(
    filterDto: FilterCollegeCategorySeatDistributionDto,
  ): Promise<PaginatedDistributionResult> {
    const { page = 1, limit = 10, search, collegeCategory, communityCategory, academicYear } = filterDto;
    const skip = (page - 1) * limit;

    const where: FindOptionsWhere<CollegeCategorySeatDistribution> = {};

    if (collegeCategory) {
      where.collegeCategory = collegeCategory;
    }

    if (communityCategory) {
      where.communityCategory = communityCategory;
    }

    if (academicYear) {
      where.academicYear = academicYear;
    }

    if (search) {
      where.name = Like(`%${search}%`);
    }

    const [data, total] = await this.distributionRepository.findAndCount({
      where,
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

  async findOne(id: string): Promise<CollegeCategorySeatDistribution> {
    const distribution = await this.distributionRepository.findOne({ where: { id } });

    if (!distribution) {
      throw new NotFoundException(
        `College category seat distribution with ID "${id}" not found.`,
      );
    }

    return distribution;
  }

  /** Soft Delete: Populates deletedAt timestamp */
  async softDelete(id: string): Promise<void> {
    const result = await this.distributionRepository.softDelete(id);

    if (result.affected === 0) {
      throw new NotFoundException(
        `College category seat distribution with ID "${id}" not found.`,
      );
    }
  }

  /** Restore: Clears deletedAt timestamp */
  async restore(id: string): Promise<CollegeCategorySeatDistribution> {
    const result = await this.distributionRepository.restore(id);

    if (result.affected === 0) {
      throw new NotFoundException(
        `Soft-deleted seat distribution with ID "${id}" not found.`,
      );
    }

    return this.findOne(id);
  }

/** Hard Delete: Permanently deletes row from MySQL table */
  async hardDelete(id: string): Promise<void> {
    const distribution = await this.distributionRepository.findOne({
      where: { id },
      withDeleted: true,
    });

    if (!distribution) {
      throw new NotFoundException(
        `College category seat distribution with ID "${id}" not found.`,
      );
    }

    await this.distributionRepository.remove(distribution);
  }

  private validatePercentageSum(rule: CreateCollegeCategorySeatDistributionDto): void {
    const selfFinancing = rule.collegeCategory === CollegeCategory.SELF_FINANCE;
    const aided = rule.collegeCategory === CollegeCategory.AIDED;
    const management = Number(rule.managementQuotaPercent ?? 0);
    const community = Number(rule.communityQuotaPercent ?? 0);
    if (selfFinancing && management !== 50)
      throw new BadRequestException('Self-financing programmes require 50% management seats');
    if (!aided && (community || (!selfFinancing && management)))
      throw new BadRequestException('Invalid community or management quota for this category');

    // Self-financing percentages distribute the remaining merit half.
    const percentages = [
      rule.generalQuotaPercent, rule.scPercent ?? 15, rule.stPercent ?? 5,
      rule.muPercent, rule.etbPercent, rule.obhPercent, rule.lcPercent, rule.obxPercent,
      community, selfFinancing ? 0 : management,
    ].map(value => Number(value ?? 0));
    const total = percentages.reduce((sum, value) => sum + value, 0);
    if (percentages.some(value => !Number.isFinite(value) || value < 0 || value > 100)
        || Math.abs(total - 100) > 0.000001)
      throw new BadRequestException('Base percentages must total 100% excluding extra seats and separate self-financing management seats');
  }
}
