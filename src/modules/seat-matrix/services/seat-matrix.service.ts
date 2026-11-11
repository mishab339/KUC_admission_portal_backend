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

      console.log(isUnaided)
      console.log(effectiveCollegeCategory)
      console.log(effectiveCommunityCategory)

    const districtName =
      college.district.districtName.toLowerCase().trim() || '';
    const isWayanad = districtName.includes('wayanad');

    console.log(districtName)
    console.log(isWayanad)

    const distribution = await this.distributionRepo.findOne({
      where: {
        collegeCategory: effectiveCollegeCategory,
        communityCategory: effectiveCommunityCategory,
        academicYear: academicYear,
      },
    });

    if (!distribution) {
      throw new NotFoundException(
        `Seat Distribution not found for ${effectiveCollegeCategory} / ${effectiveCommunityCategory} (${academicYear})`,
      );
    }

    // 4. Fetch Active Statutory Quotas & Nominees
    const statutoryQuotas = await this.statutoryRepo.find({
      where: { isActive: true, academicYear: academicYear },
    });

    const allNominees = await this.nomineeRepo.find({
      where: { isActive: true },
    });

    const applicableNominees = allNominees.filter((n) => {
      if (n.scope === NomineeScope.ALL_COLLEGES) return true;
      return n.eligibleCollegeCodes?.includes(college.collegeCode);
    });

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
  ): Promise<void> {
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

    // return this.dataSource.transaction(async (manager) => {
    //   const regularSeats = this.calculateSanctionedDistribution(
    //     sanctionedSeats,
    //     distribution,
    //     effectiveCollegeCategory,
    //     isWayanad,
    //   );

    //   // 5B. Distribute Statutory Supernumeraries
    //   const statutorySeats = this.calculateStatutorySeats(
    //     sanctionedSeats,
    //     effectiveCollegeCategory,
    //     statutoryQuotas,
    //   );

    //   // 5C. Distribute Nominee Supernumeraries
    //   const nomineeSeats = this.calculateNomineeSeats(
    //     sanctionedSeats,
    //     applicableNominees,
    //   );

    //   const ewsSeats =
    //     distribution.ewsPercent > 0
    //       ? Math.round(
    //           (sanctionedSeats * Number(distribution.ewsPercent)) / 100,
    //         )
    //       : 0;

    //   // 5E. Derived Totals
    //   const totalCapSeats =
    //     regularSeats.openSeats +
    //     regularSeats.scSeats +
    //     regularSeats.stSeats +
    //     regularSeats.sebcEtbSeats +
    //     regularSeats.sebcMuSeats +
    //     regularSeats.sebcObhSeats +
    //     regularSeats.sebcLcSeats +
    //     regularSeats.sebcObxSeats +
    //     ewsSeats;

    //   const totalPhysicalSeats =
    //     sanctionedSeats +
    //     ewsSeats +
    //     statutorySeats.pwbdSeats +
    //     statutorySeats.transgenderSeats +
    //     statutorySeats.sportsSeats +
    //     statutorySeats.childrensHomeSeats +
    //     nomineeSeats.lakshadweepSeats +
    //     nomineeSeats.jkSeats +
    //     nomineeSeats.andamanSeats +
    //     nomineeSeats.klmSeats +
    //     nomineeSeats.ulmSeats +
    //     nomineeSeats.manipurSeats +
    //     nomineeSeats.armedForcesSeats +
    //     nomineeSeats.kashmiriQuotaSeats;

    //   // 6. Find or Create SeatMatrix
    //   let matrix = await manager.findOne(SeatMatrix, {
    //     where: { collegeCourseId, admissionYear },
    //   });

    //   if (!matrix) {
    //     matrix = manager.create(SeatMatrix, {
    //       collegeCourseId,
    //       admissionYear,
    //       status: SeatMatrixStatus.DRAFT,
    //       createdBy: userId ?? null,
    //     });
    //   }

    //   Object.assign(matrix, {
    //     sanctionedSeats,
    //     ...regularSeats,
    //     ewsSeats,
    //     ...statutoryQuotas,
    //     ...nomineeSeats,
    //     totalCapSeats,
    //     totalPhysicalSeats,
    //     updatedBy: userId ?? null,
    //   });

    //   const savedMatrix = await manager.save(SeatMatrix, matrix);

    //   // 7. Initialize or Sync SeatVacancy Record
    //   let vacancy = await manager.findOne(SeatVacancy, {
    //     where: { seatMatrixId: savedMatrix.id },
    //   });

    //   if (!vacancy) {
    //     vacancy = manager.create(SeatVacancy, {
    //       seatMatrixId: savedMatrix.id,
    //       collegeCourseId,
    //       admissionYear,
    //       roundNumber: 1,
    //       initializedBy: userId ?? null,
    //     });
    //   }

    //   // Sync available seats directly from matrix (1:1 column mapping)
    //   Object.assign(vacancy, {
    //     openAvailable: savedMatrix.openSeats,
    //     openAllotted: 0,
    //     scAvailable: savedMatrix.scSeats,
    //     scAllotted: 0,
    //     stAvailable: savedMatrix.stSeats,
    //     stAllotted: 0,
    //     sebcEtbAvailable: savedMatrix.sebcEtbSeats,
    //     sebcEtbAllotted: 0,
    //     sebcMuAvailable: savedMatrix.sebcMuSeats,
    //     sebcMuAllotted: 0,
    //     sebcObhAvailable: savedMatrix.sebcObhSeats,
    //     sebcObhAllotted: 0,
    //     sebcLcAvailable: savedMatrix.sebcLcSeats,
    //     sebcLcAllotted: 0,
    //     sebcObxAvailable: savedMatrix.sebcObxSeats,
    //     sebcObxAllotted: 0,
    //     communityAvailable: savedMatrix.communitySeats,
    //     communityAllotted: 0,
    //     managementAvailable: savedMatrix.managementSeats,
    //     managementAllotted: 0,
    //     ewsAvailable: savedMatrix.ewsSeats,
    //     ewsAllotted: 0,
    //     pwbdAvailable: savedMatrix.pwbdSeats,
    //     pwbdAllotted: 0,
    //     transgenderAvailable: savedMatrix.transgenderSeats,
    //     transgenderAllotted: 0,
    //     sportsAvailable: savedMatrix.sportsSeats,
    //     sportsAllotted: 0,
    //     govtHomeAvailable: savedMatrix.childrensHomeSeats,
    //     govtHomeAllotted: 0,
    //     lakshadweepAvailable: savedMatrix.lakshadweepSeats,
    //     lakshadweepAllotted: 0,
    //     jkAvailable: savedMatrix.jkSeats,
    //     jkAllotted: 0,
    //     andamanAvailable: savedMatrix.andamanSeats,
    //     andamanAllotted: 0,
    //     klmAvailable: savedMatrix.klmSeats,
    //     klmAllotted: 0,
    //     ulmAvailable: savedMatrix.ulmSeats,
    //     ulmAllotted: 0,
    //     manipurAvailable: savedMatrix.manipurSeats,
    //     manipurAllotted: 0,
    //     armedForcesAvailable: savedMatrix.armedForcesSeats,
    //     armedForcesAllotted: 0,
    //     totalCapAvailable: savedMatrix.totalCapSeats,
    //     totalPhysicalAvailable: savedMatrix.totalPhysicalSeats,
    //     lastUpdatedBy: userId ?? null,
    //   });

    //   await manager.save(SeatVacancy, vacancy);
    //   this.logger.log(
    //     `Generated SeatMatrix and Vacancy for Course ${collegeCourseId} (${admissionYear})`,
    //   );
    //   return savedMatrix;
    // });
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

  private calculateStatutorySeats(
    sanctioned: number,
    collegeCategory: CollegeCategory,
    quotas: GlobalStatutoryQuota[],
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

      const code = String(q.quotaCategory).toUpperCase();

      if (code === SeatQuotaCategory.PWBD) seats.pwbdSeats = count;
      else if (code === SeatQuotaCategory.TRANSGENDER)
        seats.transgenderSeats = count;
      else if (code === SeatQuotaCategory.SPORTS) seats.sportsSeats = count;
      else if (code === SeatQuotaCategory.CHILDRENS_HOME)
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
      manipurSeats: 0,
      armedForcesSeats: 0,
      kashmiriQuotaSeats: 0,
    };

    for (const n of nominees) {
      const count =
        n.SeatValueType === ValueType.FIXED
          ? Math.round(n.seatsValue)
          : Math.round((sanctioned * n.seatsValue) / 100);

      switch (n.code) {
        case SeatQuotaCategory.LAKSHADWEEP:
          seats.lakshadweepSeats = count;
          break;
        case SeatQuotaCategory.JAMMU_KASHMIR:
          seats.jkSeats = count;
          break;
        case SeatQuotaCategory.ANDAMAN_NICOBAR:
          seats.andamanSeats = count;
          break;
        case SeatQuotaCategory.KLM:
          seats.klmSeats = count;
          break;
        case SeatQuotaCategory.ULM:
          seats.ulmSeats = count;
          break;
        case SeatQuotaCategory.STRIFE_HIT_STUDENTS:
          seats.manipurSeats = count;
          break;
        case SeatQuotaCategory.ARMED_FORCES:
          seats.armedForcesSeats = count;
          break;
        case SeatQuotaCategory.KASHMIRI_QUOTA:
          seats.kashmiriQuotaSeats = count;
          break;
      }
    }
    return seats;
  }
}
