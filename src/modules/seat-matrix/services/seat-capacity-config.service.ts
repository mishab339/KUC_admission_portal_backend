import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Nominee } from '@/modules/nominee/entities/nominee.entity';
import { NomineeQuotaCode } from '@/modules/nominee/enum/nominee.enum';
import {
  BulkSeatCapacityConfigDto,
  UpsertSeatCapacityConfigDto,
} from '@/modules/seat-matrix/dto/seat-capacity-config.dto';
import { SeatCapacityConfig } from '@/modules/seat-matrix/entities/college-course-capacity-config.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';

@Injectable()
export class SeatCapacityConfigService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(SeatCapacityConfig)
    private readonly configRepo: Repository<SeatCapacityConfig>,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,
    @InjectRepository(Nominee)
    private readonly nomineeRepo: Repository<Nominee>,
    @InjectRepository(SeatMatrix)
    private readonly seatMatrixRepo: Repository<SeatMatrix>,
  ) {}

  async upsert(
    collegeCourseId: string,
    dto: UpsertSeatCapacityConfigDto,
  ): Promise<SeatCapacityConfig> {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const matrix = await manager.findOne(SeatMatrix, {
        where: { collegeCourseId, academicYear: dto.academicYear ?? this.currentYear() },
        lock: { mode: 'pessimistic_write' },
      });
      if (matrix && matrix.status !== SeatMatrixStatus.DRAFT)
        throw new BadRequestException('Only draft matrices can be modified.');
      const config = await this.prepareCapacity(collegeCourseId, dto);
      const saved = await manager.save(SeatCapacityConfig, config);
      if (matrix) await manager.update(SeatMatrix, matrix.id, { updatedAt: new Date() });
      return saved;
    });
  }

  private currentYear() {
    const year = new Date().getFullYear();
    return year + '-' + (year + 1);
  }

  async prepareCapacity(collegeCourseId: string, dto: UpsertSeatCapacityConfigDto) {
    const currentYear = new Date().getFullYear();
    const academicYear =
      dto.academicYear ?? `${currentYear}-${currentYear + 1}`;

    const collegeCourse = await this.collegeCourseRepo.findOne({
      where: { id: collegeCourseId },
      relations: ['college'],
    });

    if (!collegeCourse) {
      throw new NotFoundException(
        `CollegeCourse "${collegeCourseId}" not found.`,
      );
    }

    if (dto.maxClassroomCapacity < collegeCourse.seatsCount) {
      throw new BadRequestException(
        `maxClassroomCapacity (${dto.maxClassroomCapacity}) cannot be less than sanctioned seats (${collegeCourse.seatsCount}).`,
      );
    }
    await this.assertMatrixNotPublished(collegeCourseId, academicYear);

    if (dto.allowedNomineeCodes?.length) {
      await this.validateNomineeCodes(dto.allowedNomineeCodes);
    }

    let config = await this.configRepo.findOne({
      where: { collegeCourseId: collegeCourseId },
    });

    if (!config) {
      config = this.configRepo.create({
        collegeCourseId: collegeCourseId,
      });
    }

    this.configRepo.merge(config, {
      maxClassroomCapacity: dto.maxClassroomCapacity,
      allowEws: dto.allowEws ?? config.allowEws ?? true,
      allowPwbd: dto.allowPwbd ?? config.allowPwbd ?? true,
      allowSports: dto.allowSports ?? config.allowSports ?? true,
      allowTransgender: dto.allowTransgender ?? config.allowTransgender ?? true,
      allowGovtHome: dto.allowGovtHome ?? config.allowGovtHome ??
        [CollegeCategory.GOVERNMENT, CollegeCategory.AIDED].includes(collegeCourse.college.collegeCategory),
      allowNominees: dto.allowNominees ?? config.allowNominees ?? true,
      allowedNomineeCodes:
        dto.allowedNomineeCodes !== undefined
          ? dto.allowedNomineeCodes
          : (config.allowedNomineeCodes ?? null),
    });

    return config;
  }

  /**
   * Configure all active courses in a college in one transaction.
   * Skips courses whose SeatMatrix is already PUBLISHED/LOCKED.
   */
  async bulkUpsertForCollege(
    collegeId: string,
    dto: BulkSeatCapacityConfigDto,
  ) {
    const currentYear = new Date().getFullYear();
    const academicYear =
      dto.academicYear ?? `${currentYear}-${currentYear + 1}`;
      
    const courses = await this.collegeCourseRepo.find({
      where: { collegeId: collegeId, isActive: true },
      relations: ['college'],
    });

    if (!courses.length) {
      throw new NotFoundException(
        `No active courses found for college "${collegeId}".`,
      );
    }

    if (dto.allowedNomineeCodes?.length) {
      await this.validateNomineeCodes(dto.allowedNomineeCodes);
    }

    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const updated: SeatCapacityConfig[] = [];
      const skipped: { collegeCourseId: string; reason: string }[] = [];
      for (const cc of courses) {
        const matrix = await manager.findOne(SeatMatrix, {
          where: { collegeCourseId: cc.id, academicYear },
          lock: { mode: 'pessimistic_write' },
        });

        if (matrix && matrix.status !== SeatMatrixStatus.DRAFT) {
          skipped.push({
            collegeCourseId: cc.id,
            reason: `SeatMatrix is already ${matrix.status}`,
          });
          continue;
        }

        let config = await manager.findOne(SeatCapacityConfig, {
          where: { collegeCourseId: cc.id },
        });

        if (!config) {
          config = manager.create(SeatCapacityConfig, {
            collegeCourseId: cc.id,
          });
        }

        manager.merge(SeatCapacityConfig, config, {
          maxClassroomCapacity: cc.seatsCount + dto.extraCapacityBuffer,
          allowEws: dto.allowEws ?? config.allowEws ?? true,
          allowPwbd: dto.allowPwbd ?? config.allowPwbd ?? true,
          allowSports: dto.allowSports ?? config.allowSports ?? true,
          allowTransgender:
            dto.allowTransgender ?? config.allowTransgender ?? true,
          allowGovtHome: dto.allowGovtHome ?? config.allowGovtHome ??
            [CollegeCategory.GOVERNMENT, CollegeCategory.AIDED].includes(cc.college.collegeCategory),
          allowNominees: dto.allowNominees ?? config.allowNominees ?? true,
          allowedNomineeCodes:
            dto.allowedNomineeCodes ?? config.allowedNomineeCodes ?? null,
        });

        updated.push(await manager.save(SeatCapacityConfig, config));
        if (matrix) await manager.update(SeatMatrix, matrix.id, { updatedAt: new Date() });
      }
      return { updatedCount: updated.length, skipped };
    });
  }

  async findByCollegeCourse(
    collegeCourseId: string,
  ): Promise<SeatCapacityConfig> {
    const config = await this.configRepo.findOne({
      where: { collegeCourseId },
      relations: ['collegeCourse'],
    });

    if (!config) {
      throw new NotFoundException(
        `Capacity config not found for course "${collegeCourseId}".`,
      );
    }
    return config;
  }

  async findAllByCollege(collegeId: string) {
    return this.configRepo
      .createQueryBuilder('config')
      .innerJoinAndSelect('config.collegeCourse', 'cc')
      .leftJoinAndSelect('cc.course', 'course')
      .where('cc.collegeId = :collegeId', { collegeId })
      .orderBy('course.courseName', 'ASC')
      .getMany();
  }

  private async assertMatrixNotPublished(
    collegeCourseId: string,
    academicYear: string,
  ): Promise<void> {
    const matrix = await this.seatMatrixRepo.findOne({
      where: { collegeCourseId, academicYear },
      select: { id: true, status: true },
    });

    if (
      matrix &&
      (matrix.status === SeatMatrixStatus.APPROVED || matrix.status === SeatMatrixStatus.PUBLISHED ||
        matrix.status === SeatMatrixStatus.LOCKED)
    ) {
      throw new ConflictException(
        `Cannot modify capacity config while SeatMatrix is "${matrix.status}".`,
      );
    }
  }
  private async validateNomineeCodes(codes: NomineeQuotaCode[]): Promise<void> {
    const nominees = await this.nomineeRepo.find({
      where: { code: In(codes), isActive: true },
    });

    const foundCodes = new Set(nominees.map(({ code }) => code));
    const invalidCodes = [...new Set(codes)].filter(
      (code) => !foundCodes.has(code),
    );

    if (invalidCodes.length > 0) {
      throw new BadRequestException(
        `Unknown or inactive nominee codes: ${invalidCodes.join(', ')}.`,
      );
    }
  }
}
