import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SeatQuotaTemplate } from '@/modules/seat-matrix/entities/seat-quota-template.entity';
import { CollegeNomineeConfig } from '@/modules/seat-matrix/entities/college-nominee-config.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { District } from '@/modules/location/entities/district.entity';
import { CreateSeatMatrixDto } from '@/modules/seat-matrix/dto/create-seat-matrix.dto';
import { UpdateSeatMatrixDto } from '@/modules/seat-matrix/dto/update-seat-matrix.dto';
import { SeatMatrixTwo } from '@/modules/seat-matrix/entities/seat-matrces.entity';
import { resolveSeatRule } from '@/modules/seat-matrix/config/seat-allocation-rule.config';
import { SeatMatrixEngine } from '@/modules/seat-matrix/jobs/seat-matrix-generator.engine';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import { SeatMatrixItem } from '@/modules/seat-matrix/entities/seat-matrix-item.entity';
import { SeatRuleService } from '@/modules/seat-matrix/services/seat-rule.service';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { QuotaAllocationType } from '@/modules/seat-matrix/entities/seat-rule-template/seat-rule-quota.entity';

/**
 * SeatMatrixService — stub.
 *
 * Full generation logic will be implemented in the next iteration.
 * This stub wires up all required repositories so the module compiles
 * and TypeORM registers all four entities.
 */
@Injectable()
export class SeatMatrixService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,

    @InjectRepository(SeatMatrixTwo)
    private readonly seatMatrixTwoRepo: Repository<SeatMatrixTwo>,

    @InjectRepository(SeatQuotaTemplate)
    private readonly templateRepo: Repository<SeatQuotaTemplate>,

    @InjectRepository(CollegeNomineeConfig)
    private readonly nomineeConfigRepo: Repository<CollegeNomineeConfig>,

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

    private readonly seatRuleService: SeatRuleService,
  ) {}

  // ── Placeholder methods — to be implemented ────────────────────────────────

  async previewSeatMatrix(collegeCourseId: string, academicYear = '2025-2026') {
    const collegeCourse = await this.collegeCourseRepo.findOne({
      where: { id: collegeCourseId },
      relations: ['college','college.district'],
    });

    console.log(collegeCourse)

    if (!collegeCourse) {
      throw new NotFoundException(`CollegeCourse ${collegeCourseId} not found`);
    }

    const { college, seatsCount, category } = collegeCourse;

    let collegeCategory = college.collegeCategory;
    let communityCategory = college.communityCategory;

    const isUnaided = category === CourseCategory.UNAIDED;

    // if (isUnaided) {
    //   collegeCategory = CollegeCategory.SELF_FINANCE;
    //   communityCategory = CollegeCommunityCategory.NOT_APPLICABLE;
    // }

    const ruleTemplate = resolveSeatRule(
      collegeCategory,
      communityCategory,
      college.district.districtName,
      isUnaided,
    );

    console.log(ruleTemplate);
    // const ruleTemplate = await this.seatRuleService.resolveMatchingRule(
    //   collegeCategory,
    //   communityCategory,
    //   college.districtId,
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

    return SeatMatrixEngine.generateMatrix(seatsCount, ruleTemplate);
  }

  async generateAndSave(
    collegeCourseId: string,
    academicYear = '2025-2026',
    // overrideIntake?: number,
  ): Promise<void> {
    const collegeCourse = await this.collegeCourseRepo.findOne({
      where: { id: collegeCourseId },
      relations: ['college'],
    });
    if (!collegeCourse) {
      throw new NotFoundException(`CollegeCourse ${collegeCourseId} not found`);
    }

    // const intake = overrideIntake ?? collegeCourse.seatsCount;
    const intake = collegeCourse.seatsCount

    if (!intake || intake <= 0) {
      throw new BadRequestException(
        'Sanctioned seat intake must be greater than 0',
      );
    }

    const { college, category } = collegeCourse;
    const isUnaided = category === CourseCategory.UNAIDED;

    const rule = resolveSeatRule(
      college.collegeCategory,
      college.communityCategory,
      college.districtId,
      isUnaided,
    );

    console.log(rule)
    
    const generated = SeatMatrixEngine.generateMatrix(intake, rule);

    // return this.dataSource.transaction(async (manager) => {
    //   // Check existing
    //   let seatMatrix = await manager.findOne(SeatMatrixTwo, {
    //     where: { collegeCourseId, academicYear },
    //   });

    //   if (seatMatrix && seatMatrix.status === SeatMatrixStatus.LOCKED) {
    //     throw new BadRequestException(
    //       'Seat matrix is LOCKED and cannot be regenerated.',
    //     );
    //   }

    //   if (!seatMatrix) {
    //     seatMatrix = manager.create(SeatMatrixTwo, {
    //       collegeCourseId,
    //       academicYear,
    //     });
    //   }

    //   seatMatrix.sanctionedIntake = generated.sanctionedIntake;
    //   seatMatrix.totalCapSeats = generated.totalCapSeats;
    //   seatMatrix.totalNonCapSeats = generated.totalNonCapSeats;
    //   seatMatrix.totalSupernumerarySeats = generated.totalSupernumerarySeats;
    //   seatMatrix.status = SeatMatrixStatus.DRAFT;

    //   const savedMatrix = await manager.save(SeatMatrixTwo, seatMatrix);

    //   const items = generated.items.map((item) =>
    //     manager.create(SeatMatrixItem, {
    //       seatMatrixId: savedMatrix.id,
    //       quotaCategory: item.quotaCategory,
    //       percentage: item.percentage,
    //       allocatedSeats: item.allocatedSeats,
    //       isSupernumerary: item.isSupernumerary,
    //       isCapSeat: item.isCapSeat,
    //     }),
    //   );

    //   await manager.save(SeatMatrixItem, items);

    //   return manager.findOneOrFail(SeatMatrixTwo, {
    //     where: { id: savedMatrix.id },
    //     relations: ['items'],
    //   });
    // });
  }

  async generateForCollege(collegeId: string, academicYear = '2025-2026') {
    const courses = await this.collegeCourseRepo.find({
      where: { collegeId, isActive: true },
    });

    const results: SeatMatrixTwo[] = [];
    // for (const cc of courses) {
    //   if (cc.seatsCount > 0) {
    //     results.push(await this.generateAndSave(cc.id, academicYear));
    //   }
    // }
    return results;
  }

  async publishSeatMatrix(
    id: string,
    publishedBy: string,
  ): Promise<SeatMatrixTwo> {
    const matrix = await this.seatMatrixTwoRepo.findOne({ where: { id } });
    if (!matrix) throw new NotFoundException('Seat Matrix not found');

    matrix.status = SeatMatrixStatus.PUBLISHED;
    matrix.approvedBy = publishedBy;
    matrix.publishedAt = new Date();
    return this.seatMatrixTwoRepo.save(matrix);
  }

  create(_dto: CreateSeatMatrixDto) {
    return 'SeatMatrixService.create — not yet implemented';
  }

  findAll() {
    return 'SeatMatrixService.findAll — not yet implemented';
  }

  findOne(_id: number) {
    return 'SeatMatrixService.findOne — not yet implemented';
  }

  update(_id: number, _dto: UpdateSeatMatrixDto) {
    return 'SeatMatrixService.update — not yet implemented';
  }

  remove(_id: number) {
    return 'SeatMatrixService.remove — not yet implemented';
  }
}
