import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import {
  CreateSeatRuleQuotaDto,
  CreateSeatRuleTemplateDto,
} from '@/modules/seat-matrix/dto/seat-rule.dto';
import {
  QuotaAllocationType,
  SeatRuleQuota,
} from '@/modules/seat-matrix/entities/seat-rule-template.entity.ts/seat-rule-quota.entity';
import { SeatRuleTemplateEntity } from '@/modules/seat-matrix/entities/seat-rule-template.entity.ts/seat-rule-template.entity.ts';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

@Injectable()
export class SeatRuleService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(SeatRuleTemplateEntity)
    private readonly seatTemplateRepo: Repository<SeatRuleTemplateEntity>,
  ) {}

  async createOrUpdateRule(dto: CreateSeatRuleTemplateDto) {
    const regularPercentageSum = dto.quotas
      .filter(
        (q) =>
          !q.isSupernumerary &&
          q.allocationType == QuotaAllocationType.PERCENTAGE,
      )
      .reduce((sum, q) => sum + q.percentage, 0);

    if (Math.abs(regularPercentageSum - 100.0) > 0.01) {
      throw new BadRequestException(
        `Total regular quota percentage must sum to exactly 100.00%. Current sum: ${regularPercentageSum}%`,
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const template = manager.create(SeatRuleTemplateEntity, {
        name: dto.name,
        description: dto.description,
        collegeCategory: dto.collegeCategory,
        communityCategory:
          dto.communityCategory ?? CollegeCommunityCategory.NOT_APPLICABLE,
        courseCategory: dto.courseCategory,
        districtId: dto.districtId ?? null,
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
  }

  /**
   * Dynamically fetch the matching rule from DB with specificity precedence:
   * 1. District-specific override (e.g., Wayanad SC 5% / ST 15%)
   * 2. General College Category + Community Category + Course Category match
   */

  async resolveMatchingRule(
    collegeCategory: CollegeCategory,
    communityCategory: CollegeCommunityCategory,
    districtId: number,
    academicYear: string,
  ): Promise<SeatRuleTemplateEntity> {
    // 1. Try district-specific rule first
    let rule = await this.seatTemplateRepo.findOne({
      where: {
        collegeCategory,
        communityCategory,
        districtId,
        academicYear,
        isActive: true,
      },
      relations: ['quotas'],
    });

    // 2. Fallback to general rule (districtId is NULL)
    if (!rule) {
      rule = await this.seatTemplateRepo.findOne({
        where: {
          collegeCategory,
          communityCategory,
          districtId: null as any,
          academicYear,
          isActive: true,
        },
        relations: ['quotas'],
      });
    }
    if (!rule) {
      throw new NotFoundException(
        `No Seat Rule Template configured for Category: ${collegeCategory}, Community: ${communityCategory} Year: ${academicYear}`,
      );
    }
    return rule;
  }

  /**
   * Clone all rules to a new academic year (e.g., from 2025-2026 to 2026-2027)
   */
  async duplicateRulesForNewAcademicYear(
    sourceYear: string,
    targetYear: string,
  ) {
    const existingRules = await this.seatTemplateRepo.find({
      where: { academicYear: sourceYear },
      relations: ['quotas'],
    });

    for (const rule of existingRules) {
      const newTemplate = this.seatTemplateRepo.create({
        ...rule,
        id: undefined as any,
        academicYear: targetYear,
        quotas: rule.quotas.map((q) => ({
          ...q,
          id: undefined,
          ruleTemplateId: undefined as any,
        })),
      });

      await this.seatTemplateRepo.save(newTemplate);
    }
  }
}
