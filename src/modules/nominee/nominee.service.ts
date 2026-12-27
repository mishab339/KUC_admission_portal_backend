import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateNomineeDto } from './dto/create-nominee.dto';
import { UpdateNomineeDto } from './dto/update-nominee.dto';
import {
  Nominee,
  NomineeScope,
} from '@/modules/nominee/entities/nominee.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FilterNomineesDto } from '@/modules/nominee/dto/filter-nominee.dto';
import { PaginatedResult } from '@/common/interfaces/paginated-response.interface';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import { NomineeQuotaCode } from '@/modules/nominee/enum/nominee.enum';

@Injectable()
export class NomineeService {
  private readonly logger = new Logger(NomineeService.name);
  constructor(
    @InjectRepository(Nominee)
    private readonly nomineeRepository: Repository<Nominee>,
  ) {}
  async create(createNomineeDto: CreateNomineeDto) {
    const { code, valueType, seatsCount, ...details } = createNomineeDto;
    const nominee = this.nomineeRepository.create({
      ...details, code, SeatValueType: valueType, seatsValue: seatsCount,
    });

    try {
      return await this.nomineeRepository.save(nominee);
    } catch (error: any) {
      // Handle Unique Constraint Violations
      // PostgreSQL error code for unique violation is '23505'
      // MySQL error code is 'ER_DUP_ENTRY' or 1062
      if (error.errno === 1062) {
        throw new ConflictException(
          `Nominee category with code '${code}' already exists.`,
        );
      }

      // Log unexpected errors in production (e.g., using Logger)
      throw new InternalServerErrorException(
        'An error occurred while creating the nominee category.',
      );
    }
  }

  async findAll(
    filterDto: FilterNomineesDto,
  ): Promise<PaginatedResult<Nominee>> {
    const { page = 1, limit = 10, scope, isActive, search } = filterDto;
    const skip = (page - 1) * limit;
    const queryBuilder = this.nomineeRepository.createQueryBuilder('nominee');

    // Filter by active status if provided
    if (isActive !== undefined) {
      queryBuilder.andWhere('nominee.isActive = :isActive', { isActive });
    }

    if (scope) {
      const restricted = [NomineeQuotaCode.KLM, NomineeQuotaCode.ULM];
      queryBuilder.andWhere(
        scope === NomineeScope.SPECIFIC_COLLEGES
          ? 'nominee.code IN (:...restricted)'
          : 'nominee.code NOT IN (:...restricted)',
        { restricted },
      );
    }

    if (search) {
      queryBuilder.andWhere(
        '(nominee.name LIKE :search OR nominee.code LIKE :search)',
        { search: `%${search.trim()}%` },
      );
    }

    // Default sorting by creation date
    queryBuilder.orderBy('nominee.createdAt', 'DESC');

    // Apply pagination
    queryBuilder.skip(skip).take(limit);

    const [data, total] = await queryBuilder.getManyAndCount();
    return {
      data,
      meta: {
        totalItems: total,
        itemCount: data.length,
        itemsPerPage: limit,
        totalPages: Math.ceil(total / limit),
        currentPage: page,
      },
    };
  }

  async findOne(identifier: NomineeQuotaCode | string): Promise<Nominee> {
    const normalized = identifier.trim();

    const nominee = await this.nomineeRepository.findOne({
      where: [{ id: normalized }, { code: normalized as NomineeQuotaCode }],
    });

    if (!nominee) {
      throw new NotFoundException(
        `Nominee category '${identifier}' not found.`,
      );
    }

    return nominee;
  }

  async update(
    id: string,
    updateNomineeDto: UpdateNomineeDto,
  ): Promise<Nominee> {
    const nominee = await this.nomineeRepository.findOneBy({ id });
    if (!nominee) throw new NotFoundException('Nominee not found');
    const { code, valueType, seatsCount, ...details } = updateNomineeDto;
    if (code !== undefined && code !== nominee.code)
      throw new BadRequestException('Nominee codes cannot be changed');
    if (details.isActive === false && nominee.isActive) await this.checkNomineeUsage(id);
    this.nomineeRepository.merge(nominee, details);
    if (valueType !== undefined) nominee.SeatValueType = valueType;
    if (seatsCount !== undefined) nominee.seatsValue = seatsCount;
    try {
      return await this.nomineeRepository.save(nominee);
    } catch (error: any) {
      // Catch unique index violation if they updated the code to one that already exists
      if (error.errno === 1062) {
        throw new ConflictException(
          `Nominee category with code '${nominee.code}' already exists.`,
        );
      }

      throw new InternalServerErrorException(
        'An error occurred while updating the nominee category.',
      );
    }
  }

  private async checkNomineeUsage(id: string) {
    if (await this.nomineeRepository.manager.existsBy(ApplicantReservation, { nomineeTypeId: id }))
      throw new ConflictException('This nominee is linked to an application');
  }

  async softDelete(id: string): Promise<void> {
    await this.checkNomineeUsage(id);
    const result = await this.nomineeRepository.softDelete(id);

    if (result.affected === 0) {
      throw new NotFoundException(
        `Nominee category with ID '${id}' not found or already deleted.`,
      );
    }
  }

  /**
   * Restore: Clears the `deletedAt` column to reactivate a soft-deleted record.
   */
  async restore(id: string): Promise<void> {
    const result = await this.nomineeRepository.restore(id);

    if (result.affected === 0) {
      throw new NotFoundException(
        `Soft-deleted nominee category with ID '${id}' not found.`,
      );
    }
  }

  /**
   * Hard delete: Permanently removes the row from the database table.
   */
  async hardDelete(id: string): Promise<void> {
    await this.checkNomineeUsage(id);
    const result = await this.nomineeRepository.delete(id);

    if (result.affected === 0) {
      throw new NotFoundException(
        `Nominee category with ID '${id}' not found.`,
      );
    }
  }
}
