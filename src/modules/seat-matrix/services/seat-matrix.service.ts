import {
  BadRequestException,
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
import {
  CreateSeatMatrixDto,
  UpdateSeatMatrixDto,
} from '@/modules/seat-matrix/dto/create-seat-matrix.dto';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { PaginationQueryDto } from '@/modules/colleges/dto/filter-college.dto';
import { PaginatedResult } from '@/common/interfaces/paginated-response.interface';
import { CollegeCategorySeatDistribution } from '@/modules/seat-matrix/entities/college-category-seat-distribution.entity';
import { GlobalStatutoryQuota } from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import {
  Nominee,
  NomineeScope,
} from '@/modules/nominee/entities/nominee.entity';

interface QuotaBucket {
  key: string;
  percentage: number;
  exactSeats: number;
  allocatedSeats: number;
  remainder: number;
}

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
  ) {}

  // ── Placeholder methods — to be implemented ────────────────────────────────

  async preview(collegeCourseId: string, academicYear = '2025-2026') {
    const collegeCourse = await this.collegeCourseRepo.findOne({
      where: { id: collegeCourseId },
      relations: ['college', 'college.district'],
    });

    console.log(collegeCourse);

    if (!collegeCourse) {
      throw new NotFoundException(`CollegeCourse ${collegeCourseId} not found`);
    }

    const { college, seatsCount, category } = collegeCourse;

    let collegeCategory = college.collegeCategory;
    let communityCategory = college.communityCategory;

    const isUnaided = category === CourseCategory.UNAIDED;

    if (isUnaided) {
      collegeCategory = CollegeCategory.SELF_FINANCE;
      communityCategory = CollegeCommunityCategory.NOT_APPLICABLE;
    }

    // const ruleTemplate = resolveSeatRule(
    //   collegeCategory,
    //   communityCategory,
    //   college.district.districtName,
    //   isUnaided,
    // );

    // const ruleTemplate = await this.seatRuleService.resolveMatchingRule(
    //   collegeCategory,
    //   communityCategory,
    //   college.district.districtName,
    //   academicYear,
    // );

    // const regularQuotas = ruleTemplate.quotas
    //   .filter((q) => !q.isSupernumerary)
    //   .map((q) => ({
    //     quota: q.quotaCategory,
    //     percentage: Number(q.percentage),
    //     isCapSeat: q.isCapSeat,
    //   }));

    // const supernumeraryQuotas = ruleTemplate.quotas
    //   .filter((q) => q.isSupernumerary)
    //   .map((q) => ({
    //     quota: q.quotaCategory,
    //     type: q.allocationType,
    //     value:
    //       q.allocationType === QuotaAllocationType.FIXED
    //         ? q.fixedCount
    //         : Number(q.percentage),
    //   }));

    // return SeatMatrixEngine.generateMatrix(seatsCount, {
    //   regularQuotas,
    //   supernumeraryQuotas,
    // });
  }

  // async create(
  //   collegeCourseId: string,
  //   academicYear = '2025-2026',
  //   // overrideIntake?: number,
  // ): Promise<SeatMatrixTwo> {

  //   const collegeCourse = await this.collegeCourseRepo.findOne({
  //     where: { id: collegeCourseId },
  //     relations: ['college'],
  //   });

  //   if (!collegeCourse) {
  //     throw new NotFoundException(`CollegeCourse ${collegeCourseId} not found`);
  //   }

  //   const intake = collegeCourse.seatsCount;

  //   if (!intake || intake <= 0) {
  //     throw new BadRequestException(
  //       'Sanctioned seat intake must be greater than 0',
  //     );
  //   }

  //   const { college, category } = collegeCourse;
  //   const isUnaided = category === CourseCategory.UNAIDED;

  //   const rule = resolveSeatRule(
  //     college.collegeCategory,
  //     college.communityCategory,
  //     college.districtId,
  //     isUnaided,
  //   );

  //   const generated = SeatMatrixEngine.generateMatrix(intake, rule);

  //   return this.dataSource.transaction(async (manager) => {
  //     let seatMatrix = await manager.findOne(SeatMatrixTwo, {
  //       where: { collegeCourseId, academicYear },
  //     });

  //     if (seatMatrix && seatMatrix.status === SeatMatrixStatus.LOCKED) {
  //       throw new BadRequestException(
  //         'Seat matrix is LOCKED and cannot be regenerated.',
  //       );
  //     }

  //     if (!seatMatrix) {
  //       seatMatrix = manager.create(SeatMatrixTwo, {
  //         collegeCourseId,
  //         academicYear,
  //         sanctionedIntake: generated.sanctionedIntake,
  //         totalCapSeats: generated.totalCapSeats,
  //         totalNonCapSeats: generated.totalNonCapSeats,
  //         totalSupernumerarySeats: generated.totalSupernumerarySeats,
  //         status: SeatMatrixStatus.DRAFT,
  //       });
  //     }

  //     const savedMatrix = await manager.save(SeatMatrixTwo, seatMatrix);

  //     const items = generated.items.map((item) =>
  //       manager.create(SeatMatrixItem, {
  //         seatMatrixId: savedMatrix.id,
  //         quotaCategory: item.quotaCategory,
  //         percentage: item.percentage,
  //         allocatedSeats: item.allocatedSeats,
  //         isSupernumerary: item.isSupernumerary,
  //         isCapSeat: item.isCapSeat,
  //       }),
  //     );

  //     await manager.save(SeatMatrixItem, items);

  //     return manager.findOneOrFail(SeatMatrixTwo, {
  //       where: { id: savedMatrix.id },
  //       relations: ['items'],
  //     });
  //   });
  // }

  // async generateForCollege(collegeId: string, academicYear = '2025-2026') {
  //   const courses = await this.collegeCourseRepo.find({
  //     where: { collegeId, isActive: true },
  //   });

  //   const results: SeatMatrixTwo[] = [];

  //   for (const cc of courses) {
  //     if (cc.seatsCount > 0) {
  //       results.push(await this.create(cc.id, academicYear));
  //     }
  //   }

  //   return results;
  // }

  // async publishSeatMatrix(
  //   id: string,
  //   publishedBy: string,
  // ): Promise<SeatMatrixTwo> {
  //   const matrix = await this.seatMatrixTwoRepo.findOne({ where: { id } });

  //   if (!matrix) throw new NotFoundException('Seat Matrix not found');

  //   matrix.status = SeatMatrixStatus.PUBLISHED;
  //   matrix.approvedBy = publishedBy;
  //   matrix.publishedAt = new Date();
  //   return this.seatMatrixTwoRepo.save(matrix);
  // }

  // async findAll(
  //   queryDto: PaginationQueryDto,
  // ): Promise<PaginatedResult<SeatMatrixTwo>> {
  //   const { page = 1, limit = 10 } = queryDto;
  //   const skip = (page - 1) * limit;

  //   try {
  //     const [data, totalItems] = await this.seatMatrixTwoRepo.findAndCount({
  //       skip,
  //       take: limit,
  //       order: { id: 'DESC' },
  //     });

  //     const totalPages = Math.ceil(totalItems / limit);

  //     return {
  //       data,
  //       meta: {
  //         totalItems,
  //         itemCount: data.length,
  //         itemsPerPage: limit,
  //         totalPages,
  //         currentPage: page,
  //       },
  //     };
  //   } catch (error) {
  //     this.logger.error(
  //       `Failed to fetch seat matrices list: ${(error as Error).message}`,
  //       (error as Error).stack,
  //     );

  //     throw new InternalServerErrorException(
  //       'An error occurred while retrieving seat matrices',
  //     );
  //   }
  // }

  // async findOne(id: string): Promise<SeatMatrixTwo> {
  //   try {
  //     const seatMatrix = await this.seatMatrixTwoRepo.findOne({
  //       where: { id },
  //       relations: ['items'],
  //     });

  //     if (!seatMatrix) {
  //       throw new NotFoundException(
  //         `Seat matrix with ID "${id}" was not found`,
  //       );
  //     }

  //     return seatMatrix;
  //   } catch (error: any) {
  //     if (error instanceof NotFoundException) {
  //       throw error;
  //     }

  //     this.logger.error(
  //       `Failed to fetch seat matrix with ID "${id}": ${(error as Error).message}`,
  //       (error as Error).stack,
  //     );

  //     throw new InternalServerErrorException(
  //       'An error occurred while retrieving the seat matrix',
  //     );
  //   }
  // }

  update(_id: number, _dto: UpdateSeatMatrixDto) {
    return 'SeatMatrixService.update — not yet implemented';
  }

  remove(_id: number) {
    return 'SeatMatrixService.remove — not yet implemented';
  }

  async generateSeatMatrix(
    collegeCourseId: string,
    admissionYear = '2025-2026',
    userId?: string,
  ): Promise<SeatMatrix> {
    // 1. Fetch course details with college and district relations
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

    const isUnaided = courseCategory === CourseCategory.UNAIDED;
    const effectiveCollegeCategory = isUnaided
      ? CollegeCategory.SELF_FINANCE
      : college.collegeCategory;

    const effectiveCommunityCategory = isUnaided
      ? CollegeCommunityCategory.NOT_APPLICABLE
      : college.communityCategory;

    const districtName =
      college.district.districtName.toLowerCase().trim() || '';
    const isWayanad = districtName.includes('wayanad');

    const distribution = await this.distributionRepo.findOne({
      where: {
        collegeCategory: effectiveCollegeCategory,
        communityCategory: effectiveCommunityCategory,
        academicYear: admissionYear,
      },
    });

    if (!distribution) {
      throw new NotFoundException(
        `Seat Distribution not found for ${effectiveCollegeCategory} / ${effectiveCommunityCategory} (${admissionYear})`,
      );
    }

    // 4. Fetch Active Statutory Quotas & Nominees
    const statutoryQuotas = await this.statutoryRepo.find({
      where: { isActive: true, academicYear: admissionYear },
    });

    const allNominees = await this.nomineeRepo.find({
      where: { isActive: true },
    });

    const applicableNominees = allNominees.filter((n) => {
      if (n.scope === NomineeScope.ALL_COLLEGES) return true;
      return n.eligibleCollegeCodes?.includes(college.collegeCode);
    });

    return this.dataSource.transaction(async (manager) => {
      const regularQuotas = this.calculateSanctionedDistribution(
        sanctionedSeats,
        distribution,
        effectiveCollegeCategory,
        isWayanad,
      );
    });
  }

  private calculateSanctionedDistribution(
    totalSeats: number,
    dist: CollegeCategorySeatDistribution,
    collegeCategory: CollegeCategory,
    isWayanad: boolean,
  ) {
    // Determine SC / ST percentages (Handle Wayanad invert)
    let scPct = Number(dist.scPercent);
    let stPct = Number(dist.stPercent);

    if (isWayanad && collegeCategory === CollegeCategory.GOVERNMENT) {
      scPct = 5.0;
      stPct = 15.0;
    }

    // In Self-Financing, 50% is Management Quota, 50% is Merit
    let poolForMerit = totalSeats;
    let managementSeats = 0;

    if (collegeCategory === CollegeCategory.SELF_FINANCE) {
      managementSeats = Math.round(
        (totalSeats * dist.managementQuotaPercent) / 100,
      );
      poolForMerit = totalSeats - managementSeats;
    }

    const quotas: { key: string; pct: number }[] = [
      { key: 'openSeats', pct: Number(dist.openQuotaPercent) },
      { key: 'scSeats', pct: Number(dist.scPercent) },
      { key: 'stSeats', pct: Number(dist.stPercent) },
      { key: 'sebcEtbSeats', pct: Number(dist.etbPercent) },
      { key: 'sebcMuSeats', pct: Number(dist.muPercent) },
      { key: 'sebcObhSeats', pct: Number(dist.obhPercent) },
      { key: 'sebcLcSeats', pct: Number(dist.lcPercent) },
      { key: 'sebcObxSeats', pct: Number(dist.obxPercent) },
    ];

    if (collegeCategory === CollegeCategory.AIDED) {
      quotas.push(
        { key: 'communitySeats', pct: Number(dist.communityQuotaPercent) },
        { key: 'managementSeats', pct: Number(dist.managementQuotaPercent) },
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

    buckets.sort((a, b) => a.remainder - b.remainder);

    let idx = 0;
    while (remainingToDistribute > 0 && idx < buckets.length) {
      buckets[idx].allocatedSeats += 1;
      remainingToDistribute--;
      idx++;
    }

    // Build the final map
    const result: Record<string, number> = {
      openSeats: 0,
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
}
