import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { validateConversionSettings } from './reservation-conversion.service';
import {
  CreateAllotmentRoundDto,
  UpdateAllotmentRoundDto,
} from '@/modules/allotment/dto/create-allotment-round.dto';
import {
  AllotmentRound,
  RoundStatus,
} from '@/modules/allotment/entities/allotment-round.entity';
import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

export class AllotmentRoundService {
  private readonly logger = new Logger(AllotmentRoundService.name);
  constructor(
    @InjectRepository(AllotmentRound)
    private readonly allotmentRoundRepo: Repository<AllotmentRound>,
  ) {}

  private whileAdmissionsOpen<T>(operation: (repository: Repository<AllotmentRound>) => Promise<T>) {
    return this.allotmentRoundRepo.manager.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      return operation(manager.getRepository(AllotmentRound));
    });
  }

  async create(dto: CreateAllotmentRoundDto): Promise<AllotmentRound> {
    validateConversionSettings(dto);
    if (dto.reportingStartDate && dto.reportingEndDate) {
      const startDate = new Date(dto.reportingStartDate);
      const endDate = new Date(dto.reportingEndDate);

      if (endDate <= startDate) {
        throw new BadRequestException(
          'reporting end date must be after reporting start date',
        );
      }
    }

    try {
      const allotmentRound = this.allotmentRoundRepo.create({
        ...dto,
        status: RoundStatus.UPCOMING,
      });
      return await this.whileAdmissionsOpen(repository => repository.save(allotmentRound));
    } catch (error: any) {
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      // 3. MySQL Driver Specific Error Handling
      if (error?.errno === '1062') {
        this.logger.warn(`MySQL ER_DUP_ENTRY (1062): ${error.sqlMessage}`);
        throw new ConflictException(
          'An allotment round with these unique parameters already exists',
        );
      }

      // 4. Log full stack trace internally
      this.logger.error(
        `Failed to create allotment round: ${error.message}`,
        error.stack,
      );

      // 5. Clean external error output
      throw new InternalServerErrorException(
        'An unexpected error occurred while creating the allotment round',
      );
    }
  }

  async update(
    id: string,
    dto: UpdateAllotmentRoundDto,
  ): Promise<AllotmentRound> {
    // 1. Check if entity exists
    const existingRound = await this.allotmentRoundRepo.findOne({
      where: { id },
    });

    if (!existingRound) {
      throw new NotFoundException(`Allotment round with ID "${id}" not found`);
    }

    // 2. Prevent updates on finalized/completed rounds
    if (
      ![
        RoundStatus.UPCOMING,
        RoundStatus.VACANCY_PREPARED,
        RoundStatus.ALLOTMENT_PUBLISHED,
      ].includes(existingRound.status)
    ) {
      throw new BadRequestException(
        'Reporting dates cannot change after reporting opens',
      );
    }
    if (
      existingRound.status !== RoundStatus.UPCOMING &&
      ((dto.roundType !== undefined &&
        dto.roundType !== existingRound.roundType) ||
        (dto.roundNumber !== undefined &&
          dto.roundNumber !== existingRound.roundNumber))
    ) {
      throw new BadRequestException(
        'Round type and number cannot change after preparation',
      );
    }

    const effectiveStartDate =
      dto.reportingStartDate !== undefined
        ? dto.reportingStartDate
        : existingRound.reportingStartDate;

    const effectiveEndDate =
      dto.reportingEndDate !== undefined
        ? dto.reportingEndDate
        : existingRound.reportingEndDate;

    if (effectiveStartDate && effectiveEndDate) {
      const start = new Date(effectiveStartDate);
      const end = new Date(effectiveEndDate);

      if (end <= start) {
        throw new BadRequestException(
          'reportingEndDate must be strictly after reportingStartDate',
        );
      }
    }

    // 4. Merge changes onto existing entity
    const changesConversionSettings = [
      dto.enableScStInterchange,
      dto.enableSebcRedistribution,
      dto.enableReservationConversion,
      dto.notificationReference,
    ].some((value) => value !== undefined);
    if (
      existingRound.status === RoundStatus.ALLOTMENT_PUBLISHED &&
      changesConversionSettings
    ) {
      throw new BadRequestException(
        'Conversion settings cannot change after publication',
      );
    }
    const updatedRound = this.allotmentRoundRepo.merge(existingRound, dto);
    validateConversionSettings(updatedRound);

    try {
      return await this.whileAdmissionsOpen(repository => repository.save(updatedRound));
    } catch (error: any) {
      // Preserve HttpExceptions thrown internally or by custom logic
      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      // Handle MySQL Composite Unique Constraint Violation (roundNumber + academicYear)
      if (error?.errno === '1062') {
        this.logger.warn(
          `MySQL ER_DUP_ENTRY (1062) on update [ID: ${id}]: ${error.sqlMessage}`,
        );
        throw new ConflictException(
          'An allotment round with this round number and academic year combination already exists',
        );
      }

      // Handle MySQL Foreign Key Constraint Violations
      if (error?.errno === '1452') {
        this.logger.warn(
          `MySQL ER_NO_REFERENCED_ROW_2 (1452) on update [ID: ${id}]: ${error.sqlMessage}`,
        );
        throw new BadRequestException('Referenced record does not exist');
      }

      // Log stack trace for diagnostic tracking
      this.logger.error(
        `Failed to update allotment round [ID: ${id}]: ${error.message}`,
        error.stack,
      );

      throw new InternalServerErrorException(
        'An unexpected error occurred while updating the allotment round',
      );
    }
  }
  /**
   * Retrieves all allotment rounds ordered by academic year and round number.
   */
  async findAll(academicYear?: string): Promise<AllotmentRound[]> {
    try {
      const queryBuilder = this.allotmentRoundRepo
        .createQueryBuilder('round')
        .orderBy('round.academicYear', 'DESC')
        .addOrderBy('round.roundNumber', 'ASC');

      if (academicYear) {
        queryBuilder.where('round.academicYear = :academicYear', {
          academicYear,
        });
      }

      return await queryBuilder.getMany();
    } catch (error: any) {
      this.logger.error(
        `Failed to fetch allotment rounds: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'An error occurred while fetching allotment rounds',
      );
    }
  }

  /**
   * Retrieves a single allotment round by ID.
   */
  async findOne(id: string): Promise<AllotmentRound> {
    try {
      const allotmentRound = await this.allotmentRoundRepo.findOne({
        where: { id },
      });

      if (!allotmentRound) {
        throw new NotFoundException(
          `Allotment round with ID "${id}" was not found`,
        );
      }

      return allotmentRound;
    } catch (error: any) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      this.logger.error(
        `Failed to fetch allotment round [ID: ${id}]: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'An error occurred while retrieving the allotment round',
      );
    }
  }
  /**
   * Deletes an allotment round by ID.
   * Protects active or completed rounds from accidental removal and handles foreign key constraints.
   */
  async remove(id: string): Promise<void> {
    const allotmentRound = await this.findOne(id);

    // Business Logic Guard: Prevent deletion of active or finalized rounds
    if (
      allotmentRound.status !== RoundStatus.UPCOMING &&
      allotmentRound.status !== RoundStatus.VACANCY_PREPARED
    ) {
      throw new BadRequestException(
        `Cannot delete an allotment round that is in status "${allotmentRound.status}"`,
      );
    }

    try {
      const result = await this.whileAdmissionsOpen(repository => repository.delete(id));

      if (result.affected === 0) {
        throw new NotFoundException(
          `Allotment round with ID "${id}" was not found`,
        );
      }
    } catch (error: any) {
      if (error instanceof ConflictException) throw error;
      if (
        error instanceof NotFoundException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }

      // MySQL Driver Foreign Key Constraint Violation (ER_ROW_IS_REFERENCED_2)
      if (error?.errno === '1451') {
        this.logger.warn(
          `MySQL ER_ROW_IS_REFERENCED_2 (1451) on delete [ID: ${id}]: ${error.sqlMessage}`,
        );
        throw new ConflictException(
          'Cannot delete allotment round because dependent allotment or seat records exist',
        );
      }

      this.logger.error(
        `Failed to delete allotment round [ID: ${id}]: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'An unexpected error occurred while deleting the allotment round',
      );
    }
  }

  /**
   * Soft deletes an allotment round by setting deletedAt timestamp.
   */
  async softRemove(id: string): Promise<AllotmentRound> {
    const allotmentRound = await this.allotmentRoundRepo.findOne({
      where: { id },
    });

    if (!allotmentRound) {
      throw new NotFoundException(
        `Allotment round with ID "${id}" was not found`,
      );
    }

    // Business Rule Guard: Prevent soft deletion of finalized/active rounds
    if (
      ![RoundStatus.UPCOMING, RoundStatus.VACANCY_PREPARED].includes(
        allotmentRound.status,
      )
    ) {
      throw new BadRequestException('Cannot delete a published round');
    }

    try {
      // Sets deletedAt = NOW() in MySQL and returns updated entity instance
      return await this.whileAdmissionsOpen(repository => repository.softRemove(allotmentRound));
    } catch (error: any) {
      if (error instanceof ConflictException) throw error;
      this.logger.error(
        `Failed to soft remove allotment round [ID: ${id}]: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'An unexpected error occurred while soft deleting the allotment round',
      );
    }
  }
  /**
   * Restores a previously soft-deleted allotment round.
   */
  async restore(id: string): Promise<AllotmentRound> {
    // Find entity including soft-deleted ones (withDeleted: true)
    const softDeletedRound = await this.allotmentRoundRepo.findOne({
      where: { id },
      withDeleted: true,
    });

    if (!softDeletedRound || !softDeletedRound.deletedAt) {
      throw new NotFoundException(
        `Soft-deleted allotment round with ID "${id}" was not found`,
      );
    }

    try {
      await this.whileAdmissionsOpen(repository => repository.restore(id));
      softDeletedRound.deletedAt = null;
      return softDeletedRound;
    } catch (error: any) {
      if (error instanceof ConflictException) throw error;
      this.logger.error(
        `Failed to restore allotment round [ID: ${id}]: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'An unexpected error occurred while restoring the allotment round',
      );
    }
  }

  /**
   * Optional: Query active OR soft-deleted rounds explicitly
   */
  async findAllIncludingDeleted(): Promise<AllotmentRound[]> {
    return this.allotmentRoundRepo.find({
      withDeleted: true,
    });
  }
}
