import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { UpdateSeatRuleTemplateDto } from '@/modules/seat-matrix/dto/create-seat-rule-template.dto';
import { DuplicateRuleDto } from '@/modules/seat-matrix/dto/duplicate-rule.dto';
import {
  CreateSeatRuleQuotaDto,
  CreateSeatRuleTemplateDto,
} from '@/modules/seat-matrix/dto/seat-rule.dto';
import {
  QuotaAllocationType,
  SeatRuleQuota,
} from '@/modules/seat-matrix/entities/seat-rule-template-a/seat-rule-quota.entity';
import { SeatRuleTemplateEntity } from '@/modules/seat-matrix/entities/seat-rule-template-a/seat-rule-template.entity.ts';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

@Injectable()
export class SeatRuleService {
  private readonly logger = new Logger(SeatRuleService.name);
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(SeatRuleTemplateEntity)
    private readonly seatTemplateRepo: Repository<SeatRuleTemplateEntity>,
  ) {}

  async createRule(
    dto: CreateSeatRuleTemplateDto,
  ): Promise<SeatRuleTemplateEntity> {
    this.validateQuotaPercentage(dto.quotas);
    try {
      return this.dataSource.transaction(async (manager) => {
        const template = manager.create(SeatRuleTemplateEntity, {
          name: dto.name,
          description: dto.description,
          collegeCategory: dto.collegeCategory,
          communityCategory: dto.communityCategory,
          academicYear: dto.academicYear,
        });

        const savedTemplate = await manager.save(
          SeatRuleTemplateEntity,
          template,
        );

        const quotas = dto.quotas.map((q) =>
          manager.create(SeatRuleQuota, {
            ruleTemplateId: savedTemplate.id,
            quotaCategory: q.quotaCategory,
            allocationType: q.allocationType,
            percentage: q.percentage,
            fixedCount: q.fixedCount ?? 0,
            isSupernumerary: q.isSupernumerary,
            isCapSeat: q.isCapSeat,
            displayOrder: q.displayOrder ?? 0,
          }),
        );

        await manager.save(SeatRuleQuota, quotas);

        return manager.findOneOrFail(SeatRuleTemplateEntity, {
          where: { id: savedTemplate.id },
          relations: ['quotas'],
        });
      });
    } catch (error) {
      if (error instanceof BadRequestException) throw error;

      this.logger.error(
        `Failed to create seat rule template: ${(error as Error).message}`,
        (error as Error).stack,
      );

      throw new InternalServerErrorException(
        'Failed to create seat rule template',
      );
    }
  }

  async updateRule(
    id: string,
    dto: UpdateSeatRuleTemplateDto,
  ): Promise<SeatRuleTemplateEntity> {
    try {
      return this.dataSource.transaction(async (manager) => {
        const template = await manager.findOne(SeatRuleTemplateEntity, {
          where: { id },
          relations: ['quotas'],
        });

        if (!template) {
          throw new NotFoundException(
            `Seat rule template with ID "${id}" was not found`,
          );
        }

        if (dto.quotas) {
          this.validateQuotaPercentage(dto.quotas);
        }

        Object.assign(template, {
          ...(dto.name && { name: dto.name }),
          ...(dto.description !== undefined && {
            description: dto.description,
          }),
          ...(dto.collegeCategory && { collegeCategory: dto.collegeCategory }),
          ...(dto.communityCategory && {
            communityCategory: dto.communityCategory,
          }),
          ...(dto.courseCategory && { courseCategory: dto.courseCategory }),
          ...(dto.districtId !== undefined && { districtId: dto.districtId }),
          ...(dto.academicYear && { academicYear: dto.academicYear }),
        });
        
        Object.assign(template, {
          ...dto,
        });

        await manager.save(SeatRuleTemplateEntity, template);

        if (dto.quotas) {
          await manager.delete(SeatRuleQuota, { ruleTemplateId: id });
          const newQuotas = dto.quotas.map((quota) =>
            manager.create(SeatRuleQuota, {
              ruleTemplateId: template.id,
              quotaCategory: quota.quotaCategory,
              allocationType: quota.allocationType,
              percentage: quota.percentage,
              fixedCount: quota.fixedCount ?? 0,
              isSupernumerary: quota.isSupernumerary,
              isCapSeat: quota.isCapSeat,
              displayOrder: quota.displayOrder ?? 0,
            }),
          );

          await manager.save(SeatRuleQuota, newQuotas);
        }
        return manager.findOneOrFail(SeatRuleTemplateEntity, {
          where: { id },
          relations: ['quotas'],
        });
      });
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      this.logger.error(
        `Failed to update seat rule template "${id}": ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw new InternalServerErrorException(
        `Failed to update seat rule template with ID "${id}"`,
      );
    }
  }

  async resolveMatchingRule(
    collegeCategory: CollegeCategory,
    communityCategory: CollegeCommunityCategory,
    districtName: String,
    academicYear: string,
  ): Promise<SeatRuleTemplateEntity> {
    let rule = await this.seatTemplateRepo.findOne({
      where: {
        collegeCategory,
        communityCategory,
        academicYear,
        isActive: true,
      },
      relations: ['quotas'],
    });

    if (!rule) {
      throw new NotFoundException(
        `No Seat Rule Template configured for Category: ${collegeCategory}, Community: ${communityCategory} Year: ${academicYear}`,
      );
    }

    const isWayanad =
      String(districtName).trim().toLocaleLowerCase().includes('wayanad') ??
      false;

    if (collegeCategory == CollegeCategory.GOVERNMENT && isWayanad) {
      this.applyWayanadQuotaOverrides(rule.quotas);
    }

    return rule;
  }

  async duplicateRulesForNewAcademicYear(dto: DuplicateRuleDto) {
    const existingRules = await this.seatTemplateRepo.find({
      where: { academicYear: dto.sourceYear },
      relations: ['quotas'],
    });

    if (existingRules.length === 0) {
      throw new NotFoundException(
        `No rule templates found for academic year "${dto.sourceYear}"`,
      );
    }

    const clonedTemplates = existingRules.map((rule) => {
      return this.seatTemplateRepo.create({
        ...rule,
        id: undefined,
        academicYear: dto.targetYear,
        quotas: rule.quotas.map((q) => ({
          ...q,
          id: undefined,
          ruleTemplateId: undefined,
        })),
      });
    });

    try {
      return await this.seatTemplateRepo.save(clonedTemplates);
    } catch (error) {
      this.logger.error(
        `Failed to duplicate rules from ${dto.targetYear} to ${dto.targetYear}: ${(error as Error).message}`,
        (error as Error).stack,
      );

      throw new InternalServerErrorException(
        'Failed to duplicate rule templates for the target academic year',
      );
    }
  }

  private validateQuotaPercentage(quotas: CreateSeatRuleQuotaDto[]): void {
    const regularPercentageSum = quotas
      .filter(
        (q) =>
          !q.isSupernumerary &&
          q.allocationType === QuotaAllocationType.PERCENTAGE,
      )
      .reduce((sum, q) => sum + (q.percentage || 0), 0);

    if (Math.abs(regularPercentageSum - 100.0) > 0.01) {
      throw new BadRequestException(
        `Total regular quota percentage must sum to exactly 100.00%. Current sum: ${regularPercentageSum.toFixed(2)}%`,
      );
    }
  }

  private applyWayanadQuotaOverrides(quotas: SeatRuleQuota[]): void {
    for (const quota of quotas) {
      if (quota.quotaCategory === SeatQuotaCategory.SCHEDULED_TRIBE) {
        quota.percentage = 15;
      } else if (quota.quotaCategory === SeatQuotaCategory.SCHEDULED_CASTE) {
        quota.percentage = 5;
      }
    }
  }
}
