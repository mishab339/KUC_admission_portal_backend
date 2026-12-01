import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Nominee } from '@/modules/nominee/entities/nominee.entity';
import {
  BulkSeatCapacityConfigDto,
  UpsertSeatCapacityConfigDto,
} from '@/modules/seat-matrix/dto/seat-capacity-config.dto';
import { CollegeCourseCapacityConfig } from '@/modules/seat-matrix/entities/college-course-capacity-config.entity';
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
    @InjectRepository(CollegeCourseCapacityConfig)
    private readonly configRepo: Repository<CollegeCourseCapacityConfig>,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,
    @InjectRepository(Nominee)
    private readonly nomineeRepo: Repository<Nominee>,
    @InjectRepository(SeatMatrix)
    private readonly seatMatrixRepo: Repository<SeatMatrix>,
  ) {}

  async upsert(
    dto: UpsertSeatCapacityConfigDto,
  ): Promise<CollegeCourseCapacityConfig> {
    const academicYear = dto.academicYear ?? '2025-2026';

    const collegeCourse = await this.collegeCourseRepo.findOne({
      where: { id: dto.collegeCourseId },
      relations: ['college'],
    });

    if (!collegeCourse) {
      throw new NotFoundException(
        `CollegeCourse "${dto.collegeCourseId}" not found.`,
      );
    }

    if (dto.maxClassroomCapacity < collegeCourse.seatsCount) {
      throw new BadRequestException(
        `maxClassroomCapacity (${dto.maxClassroomCapacity}) cannot be less than sanctioned seats (${collegeCourse.seatsCount}).`,
      );
    }
    await this.assertMatrixNotPublished(dto.collegeCourseId, academicYear);

    if (dto.allowedNomineeCodes?.length) {
      await this.validateNomineeCodes(dto.allowedNomineeCodes);
    }

    let config = await this.configRepo.findOne({
      where: { collegeCourseId: dto.collegeCourseId, academicYear },
    });

    if (!config) {
      config = this.configRepo.create({
        collegeCourseId: dto.collegeCourseId,
        academicYear,
      });
    }

    this.configRepo.merge(config, {
      maxClassroomCapacity: dto.maxClassroomCapacity,
      allowEws: dto.allowEws ?? config.allowEws ?? true,
      allowPwbd: dto.allowPwbd ?? config.allowPwbd ?? true,
      allowSports: dto.allowSports ?? config.allowSports ?? true,
      allowTransgender: dto.allowTransgender ?? config.allowTransgender ?? true,
      allowGovtHome: dto.allowGovtHome ?? config.allowGovtHome ?? false,
      allowNominees: dto.allowNominees ?? config.allowNominees ?? true,
      allowedNomineeCodes:
        dto.allowedNomineeCodes !== undefined
          ? dto.allowedNomineeCodes
          : (config.allowedNomineeCodes ?? null),
    });

    return this.configRepo.save(config);
  }

  /**
   * Configure all active courses in a college in one transaction.
   * Skips courses whose SeatMatrix is already PUBLISHED/LOCKED.
   */
  async bulkUpsertForCollege(dto: BulkSeatCapacityConfigDto) {
    const currentYear = new Date().getFullYear();
    const academicYear =
      dto.academicYear ?? `${currentYear}-${currentYear + 1}`;
    const courses = await this.collegeCourseRepo.find({
      where: { collegeId: dto.collegeId, isActive: true },
      relations: ['college'],
    });

    if (!courses.length) {
      throw new NotFoundException(
        `No active courses found for college "${dto.collegeId}".`,
      );
    }

    if (dto.allowedNomineeCodes?.length) {
      await this.validateNomineeCodes(dto.allowedNomineeCodes);
    }
    return this.dataSource.transaction(async (manager) => {
      const updated: CollegeCourseCapacityConfig[] = [];
      const skipped: { collegeCourseId: string; reason: string }[] = [];
      for (const cc of courses) {
        const published = await manager.findOne(SeatMatrix, {
          where: {
            collegeCourseId: cc.id,
            academicYear,
            status: In([SeatMatrixStatus.PUBLISHED, SeatMatrixStatus.LOCKED]),
          },
          select: { id: true, status: true },
        });

        if (published) {
          skipped.push({
            collegeCourseId: cc.id,
            reason: `SeatMatrix is already ${published.status}`,
          });
          continue;
        }

        let config = await manager.findOne(CollegeCourseCapacityConfig, {
          where: { collegeCourseId: cc.id, academicYear },
        });

        if (!config) {
          config = manager.create(CollegeCourseCapacityConfig, {
            collegeCourseId: cc.id,
            academicYear,
          });
        }

        manager.merge(CollegeCourseCapacityConfig, config, {
          maxClassroomCapacity: cc.seatsCount + dto.extraCapacityBuffer,
          allowEws: dto.allowEws ?? true,
          allowPwbd: dto.allowPwbd ?? true,
          allowSports: dto.allowSports ?? true,
          allowTransgender: dto.allowTransgender ?? true,
          allowGovtHome: dto.allowGovtHome ?? false,
          allowNominees: dto.allowNominees ?? true,
          allowedNomineeCodes: dto.allowedNomineeCodes ?? null,
        });

        updated.push(await manager.save(CollegeCourseCapacityConfig, config));
      }
      return { updatedCount: updated.length, skipped };
    });
  }

  async findByCollegeCourse(
    collegeCourseId: string,
    academicYear = '2025-2026',
  ): Promise<CollegeCourseCapacityConfig> {
    const config = await this.configRepo.findOne({
      where: { collegeCourseId, academicYear },
      relations: ['collegeCourse'],
    });
    if (!config) {
      throw new NotFoundException(
        `Capacity config not found for course "${collegeCourseId}" (${academicYear}).`,
      );
    }
    return config;
  }

  async findAllByCollege(collegeId: string, academicYear = '2025-2026') {
    return this.configRepo
      .createQueryBuilder('config')
      .innerJoinAndSelect('config.collegeCourse', 'cc')
      .leftJoinAndSelect('cc.course', 'course')
      .where('cc.collegeId = :collegeId', { collegeId })
      .andWhere('config.academicYear = :academicYear', { academicYear })
      .orderBy('course.name', 'ASC')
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
      (matrix.status === SeatMatrixStatus.PUBLISHED ||
        matrix.status === SeatMatrixStatus.LOCKED)
    ) {
      throw new ConflictException(
        `Cannot modify capacity config while SeatMatrix is "${matrix.status}".`,
      );
    }
  }
  private async validateNomineeCodes(
    codes: SeatQuotaCategory[],
  ): Promise<void> {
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
