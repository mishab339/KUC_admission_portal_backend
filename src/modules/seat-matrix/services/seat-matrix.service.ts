import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { District } from '@/modules/location/entities/district.entity';
import {
  CreateSeatMatrixDto,
  UpdateSeatMatrixDto,
} from '@/modules/seat-matrix/dto/create-seat-matrix.dto';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { CollegeCategorySeatDistribution } from '@/modules/seat-matrix/entities/college-category-seat-distribution.entity';
import {
  GlobalStatutoryQuota,
  QuotaValueType,
} from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import {
  Nominee,
  NomineeScope,
  ValueType,
} from '@/modules/nominee/entities/nominee.entity';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  PaginatedResult,
  SeatMatrixQueryDto,
} from '@/modules/seat-matrix/dto/seat-matrix-filter.dto';
import { SeatCapacityConfig } from '@/modules/seat-matrix/entities/college-course-capacity-config.entity';
import { NomineeQuotaCode } from '@/modules/nominee/enum/nominee.enum';

export enum SeatMatrixValidationCode {
  CAPACITY_EXCEEDED = 'CAPACITY_EXCEEDED',
  // Easy to extend later: INVALID_NOMINEE_CODE, QUOTA_MISMATCH, etc.
}

export type ValidationSeverity = 'WARNING' | 'ERROR';

export interface SeatMatrixValidationIssue {
  code: SeatMatrixValidationCode;
  severity: ValidationSeverity;
  message: string;
  meta?: Record<string, number | string | boolean>;
}

interface QuotaBucket {
  key: string;
  percentage: number;
  exactSeats: number;
  allocatedSeats: number;
  remainder: number;
}

// Allowed sort columns to prevent SQL injection via dynamic orderBy
const ALLOWED_SORT_FIELDS: Record<string, string> = {
  createdAt: 'matrix.createdAt',
  updatedAt: 'matrix.updatedAt',
  admissionYear: 'matrix.admissionYear',
  sanctionedSeats: 'matrix.sanctionedSeats',
  totalCapSeats: 'matrix.totalCapSeats',
  totalPhysicalSeats: 'matrix.totalPhysicalSeats',
  status: 'matrix.status',
};

/**
 * SeatMatrixService — stub.
 *
 * Full generation logic will be implemented in the next iteration.
 * This stub wires up all required repositories so the module compiles
 * and TypeORM registers all four entities.
 */
@Injectable()
export class SeatMatrixService {
  private readonly logger = new Logger(SeatMatrixService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,

    @InjectRepository(SeatMatrix)
    private readonly seatMatrixRepo: Repository<SeatMatrix>,

    @InjectRepository(SeatVacancy)
    private readonly seatVacancyRepo: Repository<SeatVacancy>,

    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,

    @InjectRepository(College)
    private readonly collegeRepo: Repository<College>,

    @InjectRepository(District)
    private readonly districtRepo: Repository<District>,

    @InjectRepository(CollegeCategorySeatDistribution)
    private readonly distributionRepo: Repository<CollegeCategorySeatDistribution>,

    @InjectRepository(GlobalStatutoryQuota)
    private readonly statutoryRepo: Repository<GlobalStatutoryQuota>,

    @InjectRepository(Nominee)
    private readonly nomineeRepo: Repository<Nominee>,

    @InjectRepository(SeatCapacityConfig)
    private readonly capacityConfigRepo: Repository<SeatCapacityConfig>,
  ) {}

  // ── Placeholder methods — to be implemented ────────────────────────────────

  async preview(collegeCourseId: string, academicYear?: string) {
    const currentYear = new Date().getFullYear();
    const targetedYear = academicYear ?? `${currentYear}-${currentYear + 1}`;

    const computedMatrix = await this.computeMatrix(
      collegeCourseId,
      targetedYear,
    );

    return {
      sanctionedSeats: computedMatrix.sanctionedSeats,
      ...computedMatrix.regularSeats,
      ...computedMatrix.statutorySeats,
      ...computedMatrix.nomineeSeats,
      ewsSeats: computedMatrix.ewsSeats,
      totalCapSeats: computedMatrix.totalCapSeats,
      totalPhysicalSeats: computedMatrix.totalPhysicalSeats,
      issues: computedMatrix.issues,
    };
  }

  update(_id: number, _dto: UpdateSeatMatrixDto) {
    return 'SeatMatrixService.update — not yet implemented';
  }

  remove(_id: number) {
    return 'SeatMatrixService.remove — not yet implemented';
  }

  async generateSeatMatrix(
    userId: string,
    collegeCourseId: string,
    academicYear?: string,
  ): Promise<SeatMatrix> {
    const currentYear = new Date().getFullYear();
    const targetYear = academicYear ?? `${currentYear}-${currentYear + 1}`;
    const computed = await this.computeMatrix(collegeCourseId, targetYear);

    if (!computed.canPersist) {
      throw new BadRequestException({
        message: 'Seat matrix validation failed',
        issues: computed.issues.map((issue) => ({
          ...issue,
          severity: 'ERROR' as const,
        })),
      });
    }

    return this.dataSource.transaction(async (manager) => {
      let matrix = await manager.findOne(SeatMatrix, {
        where: { collegeCourseId, academicYear: targetYear },
        lock: { mode: 'pessimistic_write' },
      });

      if (
        matrix &&
        (matrix.status === SeatMatrixStatus.PUBLISHED ||
          matrix.status === SeatMatrixStatus.LOCKED)
      ) {
        throw new ConflictException(
          `Cannot regenerate SeatMatrix in "${matrix.status}" status.`,
        );
      }

      console.log(targetYear);

      if (!matrix) {
        matrix = manager.create(SeatMatrix, {
          collegeCourseId,
          academicYear: targetYear,
          status: SeatMatrixStatus.DRAFT,
          createdBy: userId ?? null,
        });
      }

      manager.merge(SeatMatrix, matrix, {
        sanctionedSeats: computed.sanctionedSeats,
        ...computed.regularSeats,
        ewsSeats: computed.ewsSeats,
        ...computed.statutorySeats,
        ...computed.nomineeSeats,
        totalCapSeats: computed.totalCapSeats,
        totalPhysicalSeats: computed.totalPhysicalSeats,
        updatedBy: userId ?? null,
      });

      const savedMatrix = await manager.save(SeatMatrix, matrix);

      // let vacancy = await manager.findOne(SeatVacancy, {
      //   where: { seatMatrixId: savedMatrix.id },
      //   lock: { mode: 'pessimistic_write' },
      // });

      // if (!vacancy) {
      //   vacancy = manager.create(SeatVacancy, {
      //     seatMatrixId: savedMatrix.id,
      //     collegeCourseId,
      //     academicYear: targetYear,
      //     roundNumber: 1,
      //     initializedBy: userId ?? null,
      //   });
      // }

      // this.syncVacancyFromMatrix(manager, vacancy, savedMatrix, userId);
      // await manager.save(SeatVacancy, vacancy);
      this.logger.log(
        `Generated SeatMatrix & SeatVacancy for Course ${collegeCourseId} (${academicYear})`,
      );
      return savedMatrix;
    });
  }

  async generateForCollege(
    collegeId: string,
    userId: string,
    academicYear?: string,
  ): Promise<{
    generated: SeatMatrix[];
    skipped: { collegeCourseId: string; reason: string }[];
  }> {
    const collegeCourses = await this.collegeCourseRepo.find({
      where: { collegeId },
      select: { id: true },
    });

    const generated: SeatMatrix[] = [];
    const skipped: { collegeCourseId: string; reason: string }[] = [];

    for (const course of collegeCourses) {
      try {
        const matrix = await this.generateSeatMatrix(
          userId,
          course.id,
          academicYear,
        );
        generated.push(matrix);
      } catch (err: any) {
        skipped.push({
          collegeCourseId: course.id,
          reason: err?.message ?? 'Unknown error',
        });
      }
    }
    return { generated, skipped };
  }

  async publishSeatMatrix(
    id: string,
    userId: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.dataSource.transaction(async (manager) => {
      // 1. Lock the SeatMatrix row (SELECT ... FOR UPDATE) to prevent concurrent publishes
      const matrix = await manager.findOne(SeatMatrix, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!matrix) {
        throw new NotFoundException(`Seat matrix with ID "${id}" not found.`);
      }

      // 2. State transition guard
      if (matrix.status === SeatMatrixStatus.PUBLISHED) {
        throw new ConflictException('Seat matrix is already published.');
      }

      if (matrix.status !== SeatMatrixStatus.DRAFT) {
        throw new BadRequestException(
          `Cannot publish seat matrix in "${matrix.status}" status.`,
        );
      }

      // 3. Domain integrity checks before locking permanently
      this.validateMatrixBeforePublish(matrix);

      // 4. Verify & lock the associated SeatVacancy record
      const vacancy = await manager.findOne(SeatVacancy, {
        where: { seatMatrixId: matrix.id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!vacancy) {
        throw new BadRequestException(
          'Cannot publish: Seat vacancy record is missing. Regenerate the matrix first.',
        );
      }

      // 5. Transition to PUBLISHED with audit metadata
      manager.merge(SeatMatrix, matrix, {
        status: SeatMatrixStatus.PUBLISHED,
        publishedBy: userId,
        publishedAt: new Date(),
        updatedBy: userId,
      });

      await manager.save(SeatMatrix, matrix);

      return { success: true, message: 'successfully published seat matrix' };
    });
  }

  async findAll(
    queryDto: SeatMatrixQueryDto,
  ): Promise<PaginatedResult<SeatMatrix>> {
    const {
      page = 1,
      limit = 20,
      academicYear,
      status,
      collegeCourseId,
      collegeId,
      search,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    } = queryDto;

    const skip = (page - 1) * limit;

    const qb = this.seatMatrixRepo
      .createQueryBuilder('matrix')
      .leftJoinAndSelect('matrix.collegeCourse', 'collegeCourse')
      .leftJoinAndSelect('collegeCourse.college', 'college')
      .leftJoinAndSelect('collegeCourse', 'course');

    if (academicYear) {
      qb.andWhere('matrix.academicYear = :academicYear', { academicYear });
    }

    if (status) {
      qb.andWhere('matrix.status = :status', { status });
    }

    if (collegeCourseId) {
      qb.andWhere('matrix.collegeCourseId = :collegeCourseId', {
        collegeCourseId,
      });
    }

    if (collegeId) {
      qb.andWhere('collegeCourse.collegeId = :collegeId', { collegeId });
    }

    if (search?.trim()) {
      qb.andWhere(
        '(college.collegeName LIKE :search OR course.name LIKE :search OR course.code LIKE :search)',
        { search: `%${search}%` },
      );
    }

    const sortColumn = ALLOWED_SORT_FIELDS[sortBy] ?? 'matrix.createdAt';

    qb.orderBy(sortColumn, sortOrder).skip(skip).take(limit);
    const [data, total] = await qb.getManyAndCount();

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findOneByCourse(collegeCourseId: string): Promise<SeatMatrix> {
    const matrix = await this.seatMatrixRepo.findOne({
      where: { collegeCourseId },
      relations: {
        collegeCourse: {
          college: true,
          course: true,
        },
      },
      select: {
        collegeCourse: {
          id: true,
          college: { id: true, collegeName: true },
          course: { id: true, courseName: true },
        },
      },
    });

    if (!matrix) {
      throw new NotFoundException(`Seat matrix not found.`);
    }

    return matrix;
  }

  private async computeMatrix(collegeCourseId: string, academicYear: string) {
    const collegeCourse = await this.collegeCourseRepo.findOne({
      where: { id: collegeCourseId },
      relations: ['college', 'college.district'],
    });

    if (!collegeCourse) {
      throw new NotFoundException(
        `CollegeCourse with ID "${collegeCourseId}" not found`,
      );
    }

    const {
      college,
      seatsCount: sanctionedSeats,
      category: courseCategory,
    } = collegeCourse;
    if (!sanctionedSeats || sanctionedSeats <= 0) {
      throw new BadRequestException(
        'Sanctioned seats count must be greater than zero',
      );
    }

    const config = await this.capacityConfigRepo.findOne({
      where: { collegeCourseId },
    });

    if (!config) {
      throw new NotFoundException(
        `Seat capacity configuration not found for course ${collegeCourseId} (${academicYear})`,
      );
    }
    const isUnaided = courseCategory === CourseCategory.UNAIDED;

    const effectiveCollegeCategory = isUnaided
      ? CollegeCategory.SELF_FINANCE
      : college.collegeCategory;
    const effectiveCommunityCategory = isUnaided
      ? CollegeCommunityCategory.NOT_APPLICABLE
      : college.communityCategory;

    const districtName =
      college.district?.districtName?.toLowerCase().trim() ?? '';
    const isWayanad = districtName.includes('wayanad');

    const distribution = await this.distributionRepo.findOne({
      where: {
        collegeCategory: effectiveCollegeCategory,
        communityCategory: effectiveCommunityCategory,
        academicYear,
      },
    });

    if (!distribution) {
      throw new NotFoundException(
        `Seat Distribution not found for ${effectiveCollegeCategory} / ${effectiveCommunityCategory} (${academicYear})`,
      );
    }

    const [statutoryQuotas, allNominees] = await Promise.all([
      this.statutoryRepo.find({ where: { isActive: true } }),
      this.nomineeRepo.find({ where: { isActive: true } }),
    ]);

    const applicableNominees = this.filterApplicableNominees(
      allNominees,
      config,
    );

    const regularSeats = this.calculateSanctionedDistribution(
      sanctionedSeats,
      distribution,
      effectiveCollegeCategory,
      isWayanad,
    );

    const statutorySeats = this.calculateStatutorySeats(
      sanctionedSeats,
      effectiveCollegeCategory,
      statutoryQuotas,
      config,
    );

    const nomineeSeats = this.calculateNomineeSeats(
      sanctionedSeats,
      applicableNominees,
    );

    const ewsSeats =
      config.allowEws && Number(distribution.ewsPercent) > 0
        ? Math.round((sanctionedSeats * Number(distribution.ewsPercent)) / 100)
        : 0;

    const totalCapSeats =
      regularSeats.generalSeats +
      regularSeats.scSeats +
      regularSeats.stSeats +
      regularSeats.sebcEtbSeats +
      regularSeats.sebcMuSeats +
      regularSeats.sebcObhSeats +
      regularSeats.sebcLcSeats +
      regularSeats.sebcObxSeats +
      ewsSeats;

    const totalPhysicalSeats =
      sanctionedSeats +
      ewsSeats +
      statutorySeats.pwbdSeats +
      statutorySeats.transgenderSeats +
      statutorySeats.sportsSeats +
      statutorySeats.childrensHomeSeats +
      nomineeSeats.lakshadweepSeats +
      nomineeSeats.jkSeats +
      nomineeSeats.andamanSeats +
      nomineeSeats.klmSeats +
      nomineeSeats.ulmSeats +
      nomineeSeats.strifeHitSeats +
      nomineeSeats.armedForcesSeats +
      nomineeSeats.kashmiriQuotaSeats;

    const issues: SeatMatrixValidationIssue[] = [];

    if (totalPhysicalSeats > config.maxClassroomCapacity) {
      const excessSeats = totalPhysicalSeats - config.maxClassroomCapacity;

      issues.push({
        code: SeatMatrixValidationCode.CAPACITY_EXCEEDED,
        severity: 'WARNING',
        message: `Total physical seats (${totalPhysicalSeats}) exceeds maxClassroomCapacity (${config.maxClassroomCapacity}) by ${excessSeats} seat(s).`,
        meta: {
          totalPhysicalSeats,
          maxClassroomCapacity: config.maxClassroomCapacity,
          excessSeats,
        },
      });
    }

    return {
      sanctionedSeats,
      regularSeats,
      statutorySeats,
      nomineeSeats,
      ewsSeats,
      totalCapSeats,
      totalPhysicalSeats,
      canPersist: issues.length === 0,
      issues,
    };
  }

  private filterApplicableNominees(
    allNominees: Nominee[],
    config: SeatCapacityConfig,
  ): Nominee[] {
    if (!config.allowNominees) return [];
    return allNominees.filter((nominee) => {
      const hasExplicitAllowList =
        Array.isArray(config.allowedNomineeCodes) &&
        config.allowedNomineeCodes.length > 0;
      if (!hasExplicitAllowList) return false;
      return config.allowedNomineeCodes!.includes(nominee.code);
    });
  }

  private validateMatrixBeforePublish(seatMatrix: SeatMatrix): void {
    if (seatMatrix.sanctionedSeats <= 0) {
      throw new BadRequestException(
        'Cannot publish a seat matrix with zero sanctioned seats.',
      );
    }

    const calculatedCapSum =
      seatMatrix.generalSeats +
      seatMatrix.scSeats +
      seatMatrix.stSeats +
      seatMatrix.sebcEtbSeats +
      seatMatrix.sebcMuSeats +
      seatMatrix.sebcObhSeats +
      seatMatrix.sebcLcSeats +
      seatMatrix.sebcObxSeats +
      // (seatMatrix.communitySeats ?? 0) +
      // (seatMatrix.managementSeats ?? 0) +
      seatMatrix.ewsSeats;

    if (calculatedCapSum !== seatMatrix.totalCapSeats) {
      throw new BadRequestException(
        `Seat mismatch: sum of CAP categories (${calculatedCapSum}) does not equal totalCapSeats (${seatMatrix.totalCapSeats}).`,
      );
    }

    const calculatedPhysicalSum =
      seatMatrix.sanctionedSeats +
      seatMatrix.ewsSeats +
      seatMatrix.pwbdSeats +
      seatMatrix.transgenderSeats +
      seatMatrix.sportsSeats +
      seatMatrix.childrensHomeSeats +
      seatMatrix.lakshadweepSeats +
      seatMatrix.jkSeats +
      seatMatrix.andamanSeats +
      seatMatrix.klmSeats +
      seatMatrix.ulmSeats +
      seatMatrix.strifeHitSeats +
      seatMatrix.armedForcesSeats +
      seatMatrix.kashmiriQuotaSeats;
    if (calculatedPhysicalSum !== seatMatrix.totalPhysicalSeats) {
      throw new BadRequestException(
        `Seat mismatch: sum of physical seats (${calculatedPhysicalSum}) does not equal totalPhysicalSeats (${seatMatrix.totalPhysicalSeats}).`,
      );
    }
  }

  private calculateSanctionedDistribution(
    totalSeats: number,
    distribution: CollegeCategorySeatDistribution,
    collegeCategory: CollegeCategory,
    isWayanad: boolean,
  ) {
    // Determine SC / ST percentages (Handle Wayanad invert)
    let scPercent = Number(distribution.scPercent);
    let stPercent = Number(distribution.stPercent);

    if (isWayanad && collegeCategory === CollegeCategory.GOVERNMENT) {
      scPercent = 5.0;
      stPercent = 15.0;
    }

    // In Self-Financing, 50% is Management Quota, 50% is Merit
    let poolForMerit = totalSeats;
    let managementSeats = 0;

    if (collegeCategory === CollegeCategory.SELF_FINANCE) {
      managementSeats = Math.round(
        (totalSeats * distribution.managementQuotaPercent) / 100,
      );
      poolForMerit = totalSeats - managementSeats;
    }

    const quotas: { key: string; pct: number }[] = [
      { key: 'generalSeats', pct: Number(distribution.generalQuotaPercent) },
      { key: 'scSeats', pct: Number(scPercent) },
      { key: 'stSeats', pct: Number(stPercent) },
      { key: 'sebcEtbSeats', pct: Number(distribution.etbPercent) },
      { key: 'sebcMuSeats', pct: Number(distribution.muPercent) },
      { key: 'sebcObhSeats', pct: Number(distribution.obhPercent) },
      { key: 'sebcLcSeats', pct: Number(distribution.lcPercent) },
      { key: 'sebcObxSeats', pct: Number(distribution.obxPercent) },
    ];

    if (collegeCategory === CollegeCategory.AIDED) {
      quotas.push(
        {
          key: 'communitySeats',
          pct: Number(distribution.communityQuotaPercent),
        },
        {
          key: 'managementSeats',
          pct: Number(distribution.managementQuotaPercent),
        },
      );
    }

    const activeQuotas = quotas.filter((q) => q.pct > 0);

    // Hare-Niemeyer / Largest Remainder distribution
    const buckets: QuotaBucket[] = activeQuotas.map((q) => {
      const exact = (poolForMerit * q.pct) / 100.0;
      const integerPart = Math.floor(exact);

      return {
        key: q.key,
        percentage: q.pct,
        exactSeats: exact,
        allocatedSeats: integerPart,
        remainder: exact - integerPart,
      };
    });

    const allocatedSum = buckets.reduce((sum, q) => sum + q.allocatedSeats, 0);

    let remainingToDistribute = poolForMerit - allocatedSum;

    buckets.sort((a, b) => b.remainder - a.remainder);

    let idx = 0;
    while (remainingToDistribute > 0 && idx < buckets.length) {
      buckets[idx].allocatedSeats += 1;
      remainingToDistribute--;
      idx++;
    }

    // Build the final map
    const result: Record<string, number> = {
      generalSeats: 0,
      scSeats: 0,
      stSeats: 0,
      sebcEtbSeats: 0,
      sebcMuSeats: 0,
      sebcObhSeats: 0,
      sebcLcSeats: 0,
      sebcObxSeats: 0,
      communitySeats: 0,
      managementSeats,
    };

    buckets.forEach((b) => {
      result[b.key] = b.allocatedSeats;
    });

    return result;
  }

  private calculateStatutorySeats(
    sanctioned: number,
    collegeCategory: CollegeCategory,
    quotas: GlobalStatutoryQuota[],
    config: SeatCapacityConfig,
  ) {
    const seats = {
      pwbdSeats: 0,
      transgenderSeats: 0,
      sportsSeats: 0,
      childrensHomeSeats: 0,
    };

    for (const q of quotas) {
      if (
        q.applicableCollegeCategories &&
        q.applicableCollegeCategories.length > 0 &&
        !q.applicableCollegeCategories.includes(collegeCategory)
      ) {
        continue;
      }

      const count =
        q.valueType === QuotaValueType.FIXED_SEATS
          ? Math.round(Number(q.value))
          : Math.round((sanctioned * Number(q.value)) / 100);

      const code = q.quotaCategory;

      if (config.allowPwbd && code === SeatQuotaCategory.PWBD)
        seats.pwbdSeats = count;
      else if (
        config.allowTransgender &&
        code === SeatQuotaCategory.TRANSGENDER
      )
        seats.transgenderSeats = count;
      else if (config.allowSports && code === SeatQuotaCategory.SPORTS)
        seats.sportsSeats = count;
      else if (
        config.allowGovtHome &&
        code === SeatQuotaCategory.CHILDRENS_HOME_INMATES
      )
        seats.childrensHomeSeats = count;
    }

    return seats;
  }

  /**
   * Computes nominee supernumerary quotas based on matching Nominee records
   */
  private calculateNomineeSeats(sanctioned: number, nominees: Nominee[]) {
    const seats = {
      lakshadweepSeats: 0,
      jkSeats: 0,
      andamanSeats: 0,
      klmSeats: 0,
      ulmSeats: 0,
      strifeHitSeats: 0,
      armedForcesSeats: 0,
      kashmiriQuotaSeats: 0,
    };

    for (const n of nominees) {
      const count =
        n.SeatValueType === ValueType.FIXED
          ? Math.round(n.seatsValue)
          : Math.round((sanctioned * n.seatsValue) / 100);

      switch (n.code) {
        case NomineeQuotaCode.LAKSHADWEEP:
          seats.lakshadweepSeats = count;
          break;
        case NomineeQuotaCode.JAMMU_KASHMIR:
          seats.jkSeats = count;
          break;
        case NomineeQuotaCode.ANDAMAN_NICOBAR:
          seats.andamanSeats = count;
          break;
        case NomineeQuotaCode.KLM:
          seats.klmSeats = count;
          break;
        case NomineeQuotaCode.ULM:
          seats.ulmSeats = count;
          break;
        case NomineeQuotaCode.STRIFE_HIT_STUDENTS:
          seats.strifeHitSeats = count;
          break;
        case NomineeQuotaCode.ARMED_FORCES:
          seats.armedForcesSeats = count;
          break;
        case NomineeQuotaCode.KASHMIRI_QUOTA:
          seats.kashmiriQuotaSeats = count;
          break;
      }
    }
    return seats;
  }

  private syncVacancyFromMatrix(
    manager: EntityManager,
    vacancy: SeatVacancy,
    savedMatrix: SeatMatrix,
    userId?: string,
  ): SeatVacancy {
    return manager.merge(SeatVacancy, vacancy, {
      generalAvailable: savedMatrix.generalSeats,
      generalAllotted: 0,
      scAvailable: savedMatrix.scSeats,
      scAllotted: 0,
      stAvailable: savedMatrix.stSeats,
      stAllotted: 0,
      sebcEtbAvailable: savedMatrix.sebcEtbSeats,
      sebcEtbAllotted: 0,
      sebcMuAvailable: savedMatrix.sebcMuSeats,
      sebcMuAllotted: 0,
      sebcObhAvailable: savedMatrix.sebcObhSeats,
      sebcObhAllotted: 0,
      sebcLcAvailable: savedMatrix.sebcLcSeats,
      sebcLcAllotted: 0,
      sebcObxAvailable: savedMatrix.sebcObxSeats,
      sebcObxAllotted: 0,
      communityAvailable: savedMatrix.communitySeats,
      communityAllotted: 0,
      managementAvailable: savedMatrix.managementSeats,
      managementAllotted: 0,
      ewsAvailable: savedMatrix.ewsSeats,
      ewsAllotted: 0,
      pwbdAvailable: savedMatrix.pwbdSeats,
      pwbdAllotted: 0,
      transgenderAvailable: savedMatrix.transgenderSeats,
      transgenderAllotted: 0,
      sportsAvailable: savedMatrix.sportsSeats,
      sportsAllotted: 0,
      govtHomeAvailable: savedMatrix.childrensHomeSeats,
      govtHomeAllotted: 0,
      lakshadweepAvailable: savedMatrix.lakshadweepSeats,
      lakshadweepAllotted: 0,
      jkAvailable: savedMatrix.jkSeats,
      jkAllotted: 0,
      andamanAvailable: savedMatrix.andamanSeats,
      andamanAllotted: 0,
      klmAvailable: savedMatrix.klmSeats,
      klmAllotted: 0,
      ulmAvailable: savedMatrix.ulmSeats,
      ulmAllotted: 0,
      strifeHitAvailable: savedMatrix.strifeHitSeats,
      strifeHitAllotted: 0,
      armedForcesAvailable: savedMatrix.armedForcesSeats,
      armedForcesAllotted: 0,
      totalCapAvailable: savedMatrix.totalCapSeats,
      totalPhysicalAvailable: savedMatrix.totalPhysicalSeats,
      lastUpdatedBy: userId ?? null,
    });
  }
}
