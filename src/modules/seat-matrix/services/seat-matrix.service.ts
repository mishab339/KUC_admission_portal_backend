import { RoundStatus, RoundType } from '@/modules/allotment/entities/allotment-round.entity';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { QUOTA_COLUMN_PAIRS } from './seat-vacancy.service';
import { SeatCapacityConfigService } from './seat-capacity-config.service';
import { UpsertSeatCapacityConfigDto } from '../dto/seat-capacity-config.dto';
import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import {
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { District } from '@/modules/location/entities/district.entity';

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
  academicYear: 'matrix.academicYear',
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
    private readonly capacityService: SeatCapacityConfigService,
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

  async remove(id: string) {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const matrix = await manager.findOne(SeatMatrix, {
        where: { id }, lock: { mode: 'pessimistic_write' },
      });
      if (!matrix) throw new NotFoundException('Seat matrix not found');
      if (matrix.status !== SeatMatrixStatus.DRAFT)
        throw new ConflictException('Only draft matrices can be deleted');
      await manager.remove(SeatMatrix, matrix);
      return { message: 'Draft deleted' };
    });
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
      await requireOpenAdmissions(manager);
      let matrix = await manager.findOne(SeatMatrix, {
        where: { collegeCourseId, academicYear: targetYear },
        lock: { mode: 'pessimistic_write' },
      });

      if (
        matrix && matrix.status !== SeatMatrixStatus.DRAFT
      ) {
        throw new ConflictException(
          `Cannot regenerate SeatMatrix in "${matrix.status}" status.`,
        );
      }

      if (!matrix) {
        matrix = manager.create(SeatMatrix, {
          collegeCourseId,
          academicYear: targetYear,
          status: SeatMatrixStatus.DRAFT,
          createdBy: userId ?? null,
        });
      }

      manager.merge(SeatMatrix, matrix, this.draftValues(computed, userId));

      const savedMatrix = await manager.save(SeatMatrix, matrix);

      this.logger.log(
        `Generated SeatMatrix for Course ${collegeCourseId} (${targetYear})`,
      );
      return savedMatrix;
    });
  }

  private draftValues(computed: Awaited<ReturnType<SeatMatrixService['computeMatrix']>>, userId: string) {
    return {
        sanctionedSeats: computed.sanctionedSeats,
        ...computed.regularSeats,
        ewsSeats: computed.ewsSeats,
        ...computed.statutorySeats,
        ...computed.nomineeSeats,
        totalCapSeats: computed.totalCapSeats,
        totalPhysicalSeats: computed.totalPhysicalSeats,
        updatedBy: userId ?? null,
      };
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

  filters() {
    return this.seatMatrixRepo.createQueryBuilder('matrix')
      .innerJoin('matrix.collegeCourse', 'mapping')
      .innerJoin('mapping.college', 'college')
      .innerJoin('mapping.course', 'course')
      .select('mapping.id', 'collegeCourseId').addSelect('mapping.collegeId', 'collegeId')
      .addSelect('mapping.category', 'category').addSelect('college.collegeName', 'collegeName')
      .addSelect('course.courseName', 'courseName').distinct(true)
      .orderBy('college.collegeName').addOrderBy('course.courseName').getRawMany();
  }

  async updateDraft(id: string, userId: string, dto: UpsertSeatCapacityConfigDto, updatedAt: string) {
    return this.dataSource.transaction(async manager => {
      await requireOpenAdmissions(manager);
      const matrix = await manager.findOne(SeatMatrix, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!matrix) throw new NotFoundException('Matrix not found.');
      if (matrix.status !== SeatMatrixStatus.DRAFT || matrix.updatedAt.toISOString() !== updatedAt)
        throw new ConflictException('Draft changed. Reload before editing.');
      const { collegeCourseId, academicYear } = matrix;
      const config = await this.capacityService.prepareCapacity(collegeCourseId, { ...dto, academicYear });
      const computed = await this.computeMatrix(collegeCourseId, academicYear, config);
      if (!computed.canPersist || computed.issues.length)
        throw new BadRequestException(computed.issues[0]?.message ?? 'Invalid seat configuration');
      await manager.save(SeatCapacityConfig, config);
      manager.merge(SeatMatrix, matrix, this.draftValues(computed, userId));
      matrix.updatedAt = new Date();
      return manager.save(SeatMatrix, matrix);
    });
  }

  publishSeatMatrix(id: string, userId: string) {
    return this.reviewMatrix(id, userId, 'publish');
  }

  async reviewMatrix(
    id: string,
    userId: string,
    action: 'publish' | 'verify' | 'reopen',
    updatedAt?: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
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

      if (action !== 'publish' && matrix.updatedAt.toISOString() !== updatedAt)
        throw new ConflictException('Matrix changed. Reload before reviewing.');
      if (action === 'reopen') {
        if (matrix.status !== SeatMatrixStatus.APPROVED) throw new ConflictException('Only verified matrices can be reopened.');
        matrix.status = SeatMatrixStatus.DRAFT;
        matrix.updatedBy = userId;
        await manager.save(SeatMatrix, matrix);
        return { success: true, message: 'Matrix returned to draft' };
      }
      if (matrix.status !== SeatMatrixStatus.DRAFT && !(action === 'publish' && matrix.status === SeatMatrixStatus.APPROVED)) {
        throw new BadRequestException(
          `Cannot review seat matrix in "${matrix.status}" status.`,
        );
      }

      // 3. Domain integrity checks before locking permanently
      const preview = await this.preview(matrix.collegeCourseId, matrix.academicYear);
      if (preview.issues.length) throw new BadRequestException(preview.issues[0].message);
      for (const [field, value] of Object.entries(matrix)) {
        if (field.endsWith('Seats') && Reflect.get(preview, field) !== value)
          throw new ConflictException('Configuration changed. Regenerate and review the draft before publishing.');
      }
      this.validateMatrixBeforePublish(matrix);

      if (action === 'verify') {
        matrix.status = SeatMatrixStatus.APPROVED;
        matrix.updatedBy = userId;
        await manager.save(SeatMatrix, matrix);
        return { success: true, message: 'Matrix verified' };
      }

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

  async getPublishedCollegeMatrices(userId: string, collegeId: string) {
    if (!userId || !collegeId) throw new ForbiddenException('College account required');

    const matrices = await this.seatMatrixRepo.createQueryBuilder('matrix')
      .innerJoin('matrix.collegeCourse', 'mapping')
      .innerJoin('mapping.college', 'college')
      .innerJoin('mapping.course', 'course')
      .addSelect(['mapping.id', 'mapping.category', 'course.id', 'course.courseName', 'course.courseCode'])
      .where('college.id = :collegeId AND college.userId = :userId', { collegeId, userId })
      .andWhere('college.isActive = true AND mapping.isActive = true AND course.isActive = true')
      .andWhere('course.courseType = :type', { type: CourseType.UG })
      .andWhere('matrix.status = :published', { published: SeatMatrixStatus.PUBLISHED })
      .orderBy('matrix.academicYear', 'DESC')
      .addOrderBy('course.courseName', 'ASC')
      .addOrderBy('mapping.category', 'ASC')
      .getMany();

    if (!matrices.length) return [];

    const vacancies = await this.seatVacancyRepo.createQueryBuilder('vacancy')
      .innerJoin('vacancy.seatMatrix', 'matrix',
        'matrix.collegeCourseId = vacancy.collegeCourseId AND matrix.academicYear = vacancy.academicYear')
      .innerJoin('vacancy.round', 'round')
      .addSelect(['round.id', 'round.roundNumber'])
      .where('vacancy.seatMatrixId IN (:...ids)', { ids: matrices.map(matrix => matrix.id) })
      .andWhere('round.roundType <> :trial', { trial: RoundType.TRIAL })
      .andWhere('round.status IN (:...statuses)', {
        statuses: [RoundStatus.ALLOTMENT_PUBLISHED, RoundStatus.REPORTING_OPEN,
          RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED],
      })
      .orderBy('round.roundNumber', 'DESC')
      .getMany();

    const roundsByMatrix = new Map<string, SeatVacancy[]>();
    for (const vacancy of vacancies) {
      const rounds = roundsByMatrix.get(vacancy.seatMatrixId) ?? [];
      rounds.push(vacancy);
      roundsByMatrix.set(vacancy.seatMatrixId, rounds);
    }

    return matrices.map(matrix => {
      const { course, category } = matrix.collegeCourse;
      return {
        id: matrix.id,
        academicYear: matrix.academicYear,
        courseName: course.courseName,
        courseCode: course.courseCode,
        funding: category,
        sanctionedSeats: matrix.sanctionedSeats,
        totalSeats: matrix.totalPhysicalSeats,
        categories: QUOTA_COLUMN_PAIRS.map(pair => ({
          code: pair.matrixCol,
          seats: matrix[pair.matrixCol],
        })),
        rounds: (roundsByMatrix.get(matrix.id) ?? []).map(vacancy => ({
          roundNumber: vacancy.round.roundNumber,
          categories: QUOTA_COLUMN_PAIRS.map(pair => ({
            code: pair.matrixCol,
            allotted: vacancy[pair.allotCol],
            vacant: vacancy[pair.availCol],
          })),
        })),
      };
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
      .leftJoinAndSelect('collegeCourse.course', 'course');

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
        '(college.collegeName LIKE :search OR college.collegeCode LIKE :search OR course.courseName LIKE :search OR course.courseCode LIKE :search OR collegeCourse.category LIKE :search)',
        { search: `%${search}%` },
      );
    }

    const sortColumn = ALLOWED_SORT_FIELDS[sortBy] ?? 'matrix.createdAt';

    qb.orderBy(sortColumn, sortOrder).addOrderBy('matrix.id', 'ASC').skip(skip).take(limit);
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

  private async computeMatrix(collegeCourseId: string, academicYear: string, proposedCapacity?: SeatCapacityConfig) {
    const collegeCourse = await this.collegeCourseRepo.findOne({
      where: { id: collegeCourseId },
      relations: ['college', 'college.district'],
    });

    if (!collegeCourse) {
      throw new NotFoundException(
        `CollegeCourse with ID "${collegeCourseId}" not found`,
      );
    }

    if (!collegeCourse.isActive || !collegeCourse.college.isActive)
      throw new BadRequestException('Cannot generate seats for an inactive college or programme offering');

    const {
      college,
      seatsCount: sanctionedSeats,
      category: courseCategory,
    } = collegeCourse;
    if (!Number.isInteger(sanctionedSeats) || sanctionedSeats <= 0) {
      throw new BadRequestException(
        'Sanctioned seats count must be greater than zero',
      );
    }

    const config = proposedCapacity ?? await this.capacityConfigRepo.findOne({
      where: { collegeCourseId },
    });

    if (!config) {
      throw new NotFoundException(
        `Seat capacity configuration not found for course ${collegeCourseId} (${academicYear})`,
      );
    }
    const usesSelfFinancingDistribution =
      courseCategory === CourseCategory.UNAIDED ||
      college.collegeCategory === CollegeCategory.SELF_FINANCE ||
      college.collegeCategory === CollegeCategory.GOVT_EDUCATIONAL_INSTITUTION;

    const effectiveCollegeCategory = usesSelfFinancingDistribution
      ? CollegeCategory.SELF_FINANCE
      : college.collegeCategory;
    const effectiveCommunityCategory = usesSelfFinancingDistribution || college.collegeCategory === CollegeCategory.GOVERNMENT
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
      college.collegeCode,
    );

    const regularSeats = this.calculateSanctionedDistribution(
      sanctionedSeats,
      distribution,
      effectiveCollegeCategory,
      isWayanad,
    );

    const statutorySeats = this.calculateStatutorySeats(
      sanctionedSeats,
      college.collegeCategory,
      statutoryQuotas,
      config,
    );

    const nomineeSeats = this.calculateNomineeSeats(
      sanctionedSeats,
      applicableNominees,
    );

    const isMinorityCollege =
      college.communityCategory === CollegeCommunityCategory.FORWARD_MINORITY ||
      college.communityCategory === CollegeCommunityCategory.BACKWARD_MINORITY;
    const ewsSeats =
      !isMinorityCollege &&
      config.allowEws &&
      Number(distribution.ewsPercent ?? 0) > 0
        ? Math.round(
            (sanctionedSeats * Number(distribution.ewsPercent ?? 0)) / 100,
          )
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
    collegeCode: string,
  ): Nominee[] {
    if (!config.allowNominees || !config.allowedNomineeCodes?.length) return [];
    const allowedCodes = config.allowedNomineeCodes;
    return allNominees.filter((nominee) => {
      if (!allowedCodes.includes(nominee.code)) return false;
      if (nominee.code === NomineeQuotaCode.KLM) {
        return ['KU-001-GOVINDAPAI-MEMORIAL', 'KU-002-GOVT-COLLEGE-KASARAG'].includes(collegeCode);
      }
      if (nominee.code === NomineeQuotaCode.ULM) {
        return collegeCode === 'KU-007-GOVT-BRENNEN-COLLEGE';
      }
      return true;
    });
  }

  private validateMatrixBeforePublish(seatMatrix: SeatMatrix): void {
    for (const [field, count] of Object.entries(seatMatrix)) {
      if (field.endsWith('Seats') && (!Number.isInteger(count) || count < 0)) {
        throw new BadRequestException('Invalid seat count for ' + field);
      }
    }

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
      seatMatrix.ewsSeats;

    if (calculatedCapSum !== seatMatrix.totalCapSeats) {
      throw new BadRequestException(
        `Seat mismatch: sum of CAP categories (${calculatedCapSum}) does not equal totalCapSeats (${seatMatrix.totalCapSeats}).`,
      );
    }

    const regularSeats =
      calculatedCapSum -
      seatMatrix.ewsSeats +
      seatMatrix.communitySeats +
      seatMatrix.managementSeats;
    if (regularSeats !== seatMatrix.sanctionedSeats) {
      throw new BadRequestException(
        'Regular quotas must add up to the sanctioned seats.',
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
    let scPercent = Number(distribution.scPercent ?? 0);
    let stPercent = Number(distribution.stPercent ?? 0);

    if (isWayanad && collegeCategory === CollegeCategory.GOVERNMENT) {
      scPercent = 5.0;
      stPercent = 15.0;
    }

    // In Self-Financing, 50% is Management Quota, 50% is Merit
    let poolForMerit = totalSeats;
    let managementSeats = 0;

    if (collegeCategory === CollegeCategory.SELF_FINANCE) {
      if (Number(distribution.managementQuotaPercent ?? 0) !== 50) {
        throw new BadRequestException(
          'Self-financing programmes require 50% management seats.',
        );
      }
managementSeats = Math.round(
        (totalSeats * distribution.managementQuotaPercent) / 100,
      );
      poolForMerit = totalSeats - managementSeats;
    }

    const quotas: { key: string; pct: number }[] = [
      {
        key: 'generalSeats',
        pct: Number(distribution.generalQuotaPercent ?? 0),
      },
      { key: 'scSeats', pct: Number(scPercent) },
      { key: 'stSeats', pct: Number(stPercent) },
      { key: 'sebcEtbSeats', pct: Number(distribution.etbPercent ?? 0) },
      { key: 'sebcMuSeats', pct: Number(distribution.muPercent ?? 0) },
      { key: 'sebcObhSeats', pct: Number(distribution.obhPercent ?? 0) },
      { key: 'sebcLcSeats', pct: Number(distribution.lcPercent ?? 0) },
      { key: 'sebcObxSeats', pct: Number(distribution.obxPercent ?? 0) },
    ];

    if (collegeCategory === CollegeCategory.AIDED) {
      quotas.push(
        {
          key: 'communitySeats',
          pct: Number(distribution.communityQuotaPercent ?? 0),
        },
        {
          key: 'managementSeats',
          pct: Number(distribution.managementQuotaPercent ?? 0),
        },
      );
    }

    const totalPercentage = quotas.reduce((sum, quota) => sum + quota.pct, 0);
    if (
      quotas.some(({ pct }) => !Number.isFinite(pct) || pct < 0 || pct > 100) ||
      Math.abs(totalPercentage - 100) > 0.000001
    ) {
      throw new BadRequestException(
        'Seat percentages must be valid and add up to 100%.',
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
        remainder: Math.round((exact - integerPart) * 10000),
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
          seats.kashmiriQuotaSeats = Math.min(
            count,
            Math.floor(sanctioned / 20),
          );
          break;
      }
    }
    return seats;
  }
}
