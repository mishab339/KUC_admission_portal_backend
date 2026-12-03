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
    const { code, ...rest } = createNomineeDto;
    // // 1. Business Logic: Sanitize dependent fields based on Scope
    // let sanitizedCollegeCodes = eligibleCollegeCodes ?? null;

    // if (scope === NomineeScope.ALL_COLLEGES) {
    //   sanitizedCollegeCodes = null;
    // } else if (scope === NomineeScope.SPECIFIC_COLLEGES) {
    //   if (!sanitizedCollegeCodes || sanitizedCollegeCodes.length === 0) {
    //     throw new BadRequestException(
    //       'Specific colleges scope requires at least one eligible college code.',
    //     );
    //   }
    // }

    const nominee = this.nomineeRepository.create({
      ...rest,
      code,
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
      queryBuilder.andWhere('nominee.scope = :scope', { scope });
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
    // 1. Preload combines the existing DB record with the DTO changes
    const nominee = await this.nomineeRepository.preload({
      id,
      ...updateNomineeDto,
    });

    // 2. Handle Not Found
    if (!nominee) {
      throw new NotFoundException(
        `Nominee category with ID '${id}' not found.`,
      );
    }

    // 3. Apply standard formatting
    if (updateNomineeDto.code) {
      nominee.code = updateNomineeDto.code;
    }

    // // 4. Re-run Business Logic on the combined entity
    // if (nominee.scope === NomineeScope.ALL_COLLEGES) {
    //   // Force clear the colleges if scope was changed to ALL_COLLEGES
    //   nominee.eligibleCollegeCodes = null;
    // } else if (nominee.scope === NomineeScope.SPECIFIC_COLLEGES) {
    //   if (
    //     !nominee.eligibleCollegeCodes ||
    //     nominee.eligibleCollegeCodes.length === 0
    //   ) {
    //     throw new BadRequestException(
    //       'Specific colleges scope requires at least one eligible college code.',
    //     );
    //   }
    // }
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

  /**
   * Soft delete: Populates `deletedAt` timestamp without removing the database row.
   * TypeORM find queries automatically ignore soft-deleted entities by default.
   */
  async softDelete(id: string): Promise<void> {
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
    const result = await this.nomineeRepository.delete(id);

    if (result.affected === 0) {
      throw new NotFoundException(
        `Nominee category with ID '${id}' not found.`,
      );
    }
  }
}
