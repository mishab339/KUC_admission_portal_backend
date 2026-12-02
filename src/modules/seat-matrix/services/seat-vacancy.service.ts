import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '@/modules/allotment/entities/allotment-round.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import {
  ConversionLogEntry,
  SeatVacancy,
} from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

const QUOTA_COLUMN_PAIRS = [
  {
    matrixCol: 'generalSeats',
    availCol: 'openAvailable',
    allotCol: 'openAllotted',
    isCap: true,
  },
  {
    matrixCol: 'scSeats',
    availCol: 'scAvailable',
    allotCol: 'scAllotted',
    isCap: true,
  },
  {
    matrixCol: 'stSeats',
    availCol: 'stAvailable',
    allotCol: 'stAllotted',
    isCap: true,
  },
  {
    matrixCol: 'sebcEtbSeats',
    availCol: 'sebcEtbAvailable',
    allotCol: 'sebcEtbAllotted',
    isCap: true,
  },
  {
    matrixCol: 'sebcMuSeats',
    availCol: 'sebcMuAvailable',
    allotCol: 'sebcMuAllotted',
    isCap: true,
  },
  {
    matrixCol: 'sebcObhSeats',
    availCol: 'sebcObhAvailable',
    allotCol: 'sebcObhAllotted',
    isCap: true,
  },
  {
    matrixCol: 'sebcLcSeats',
    availCol: 'sebcLcAvailable',
    allotCol: 'sebcLcAllotted',
    isCap: true,
  },
  {
    matrixCol: 'sebcObxSeats',
    availCol: 'sebcObxAvailable',
    allotCol: 'sebcObxAllotted',
    isCap: true,
  },
  {
    matrixCol: 'ewsSeats',
    availCol: 'ewsAvailable',
    allotCol: 'ewsAllotted',
    isCap: true,
  },
  {
    matrixCol: 'communitySeats',
    availCol: 'communityAvailable',
    allotCol: 'communityAllotted',
    isCap: false,
  },
  {
    matrixCol: 'managementSeats',
    availCol: 'managementAvailable',
    allotCol: 'managementAllotted',
    isCap: false,
  },
  {
    matrixCol: 'pwbdSeats',
    availCol: 'pwbdAvailable',
    allotCol: 'pwbdAllotted',
    isCap: false,
  },
  {
    matrixCol: 'transgenderSeats',
    availCol: 'transgenderAvailable',
    allotCol: 'transgenderAllotted',
    isCap: false,
  },
  {
    matrixCol: 'sportsSeats',
    availCol: 'sportsAvailable',
    allotCol: 'sportsAllotted',
    isCap: false,
  },
  {
    matrixCol: 'childrensHomeSeats',
    availCol: 'govtHomeAvailable',
    allotCol: 'govtHomeAllotted',
    isCap: false,
  },
  {
    matrixCol: 'lakshadweepSeats',
    availCol: 'lakshadweepAvailable',
    allotCol: 'lakshadweepAllotted',
    isCap: false,
  },
  {
    matrixCol: 'jkSeats',
    availCol: 'jkAvailable',
    allotCol: 'jkAllotted',
    isCap: false,
  },
  {
    matrixCol: 'andamanSeats',
    availCol: 'andamanAvailable',
    allotCol: 'andamanAllotted',
    isCap: false,
  },
  {
    matrixCol: 'klmSeats',
    availCol: 'klmAvailable',
    allotCol: 'klmAllotted',
    isCap: false,
  },
  {
    matrixCol: 'ulmSeats',
    availCol: 'ulmAvailable',
    allotCol: 'ulmAllotted',
    isCap: false,
  },
  {
    matrixCol: 'strifeHitSeats',
    availCol: 'manipurAvailable',
    allotCol: 'manipurAllotted',
    isCap: false,
  },
  {
    matrixCol: 'armedForcesSeats',
    availCol: 'armedForcesAvailable',
    allotCol: 'armedForcesAllotted',
    isCap: false,
  },
] as const;

export interface PrepareVacancyOptions {
  /** Recompute vacancies if round is still in VACANCY_PREPARED state */
  forceRegenerate?: boolean;
  /** Apply SC/ST/SEBC -> Open de-reservation (auto-enabled for SUPPLEMENTARY) */
  applyDeReservation?: boolean;
}

@Injectable()
export class SeatVacancyService {
  private readonly logger = new Logger(SeatVacancyService.name);
  private readonly BATCH_SIZE = 500;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(SeatVacancy)
    private readonly seatVacancyRepo: Repository<SeatVacancy>,
    @InjectRepository(AllotmentRound)
    private readonly roundRepo: Repository<AllotmentRound>,
  ) {}

  /**
   * Entry point called before running ANY allotment round.
   * - Trial / Round 1: initializes vacancies from PUBLISHED SeatMatrix rows.
   * - Round 2+: rolls over vacancies from the previous round (after reporting reconciliation)
   *   and optionally runs prospectus de-reservation for Supplementary rounds.
   */

  async prepareVacanciesForRound(
    roundId: string,
    userId: string,
    options: PrepareVacancyOptions = {},
  ): Promise<{
    roundId: string;
    roundNumber: number;
    coursesPrepared: number;
  }> {
    return this.dataSource.transaction(async (manager) => {
      // 1. Lock the target round to prevent concurrent preparation
      const round = await manager.findOne(AllotmentRound, {
        where: { id: roundId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!round) {
        throw new NotFoundException(`AllotmentRound "${roundId}" not found.`);
      }

      // 2. State machine guard
      if (
        round.status !== RoundStatus.UPCOMING &&
        !(
          round.status === RoundStatus.VACANCY_PREPARED &&
          options.forceRegenerate
        )
      ) {
        throw new ConflictException(
          `Cannot prepare vacancies when round is in "${round.status}" status.`,
        );
      }

      // Clear any previous draft vacancies for this round if regenerating
      if (options.forceRegenerate) {
        await manager.delete(SeatVacancy, {
          roundNumber: round.roundNumber,
          admissionYear: round.academicYear,
        });
      }

      let coursesPrepared = 0;

      if (round.roundType === RoundType.TRIAL || round.roundNumber === 1) {
        coursesPrepared = await this.initializeFromBaseMatrices(
          manager,
          round,
          userId,
        );
      } else {
        const shouldDeReserve =
          options.applyDeReservation ??
          round.roundType === RoundType.SUPPLEMENTARY;

        coursesPrepared = await this.rolloverFromPreviousRound(
          manager,
          round,
          userId,
          shouldDeReserve,
        );
      }
      round.status = RoundStatus.VACANCY_PREPARED;
      await manager.save(AllotmentRound, round);

      this.logger.log(
        `Prepared ${coursesPrepared} vacancy records for Round #${round.roundNumber} (${round.roundType}, ${round.academicYear}).`,
      );

      return {
        roundId: round.id,
        roundNumber: round.roundNumber,
        coursesPrepared,
      };
    });
  }

  private async initializeFromBaseMatrices(
    manager: EntityManager,
    round: AllotmentRound,
    userId: string,
  ): Promise<number> {
    const matrices = await manager.find(SeatMatrix, {
      where: {
        academicYear: round.academicYear,
        status: SeatMatrixStatus.PUBLISHED,
      },
    });

    if (!matrices.length) {
      throw new BadRequestException(
        `No PUBLISHED SeatMatrix records found for academic year "${round.academicYear}".`,
      );
    }

    const buffer: SeatVacancy[] = [];

    for (const matrix of matrices) {
      const vacancy = manager.create(SeatVacancy, {
        seatMatrixId: matrix.id,
        collegeCourseId: matrix.collegeCourseId,
        roundNumber: round.roundNumber,
        admissionYear: round.academicYear,
        initializedBy: userId,
        lastUpdatedBy: userId,
        conversionLog: null,
        totalCapAvailable: matrix.totalCapSeats,
        totalPhysicalAvailable: matrix.totalPhysicalSeats,
      });

      for (const pair of QUOTA_COLUMN_PAIRS) {
        const total = Number((matrix as any)[pair.matrixCol] ?? 0);
        (vacancy as any)[pair.availCol] = total;
        (vacancy as any)[pair.allotCol] = 0;
      }

      buffer.push(vacancy);

      if (buffer.length >= this.BATCH_SIZE) {
        await manager.save(SeatVacancy, buffer);
        buffer.length = 0;
      }
    }

    if (buffer.length > 0) {
      await manager.save(SeatVacancy, buffer);
    }

    return matrices.length;
  }

  // ── Round 2+: Rollover from Previous Round ────────────────────────────────
  private async rolloverFromPreviousRound(
    manager: EntityManager,
    round: AllotmentRound,
    userId: string,
    applyDeReservation: boolean,
  ): Promise<number> {
    const prevRound = await manager.findOne(AllotmentRound, {
      where: {
        academicYear: round.academicYear,
        roundNumber: round.roundNumber - 1,
      },
    });

    if (!prevRound) {
      throw new NotFoundException(
        `Previous round (#${round.roundNumber - 1}) not found for "${round.academicYear}".`,
      );
    }

    if (
      prevRound.status !== RoundStatus.REPORTING_CLOSED &&
      prevRound.status !== RoundStatus.COMPLETED
    ) {
      throw new ConflictException(
        `Previous round (#${prevRound.roundNumber}) reporting must be closed before preparing Round #${round.roundNumber}. Current status: ${prevRound.status}`,
      );
    }

    const prevVacancies = await manager.find(SeatVacancy, {
      where: {
        academicYear: round.academicYear,
        roundNumber: prevRound.roundNumber,
      },
    });

    if (!prevVacancies.length) {
      throw new BadRequestException(
        `No vacancy records found in previous round (#${prevRound.roundNumber}).`,
      );
    }

    const buffer: SeatVacancy[] = [];

    for (const prev of prevVacancies) {
      const next = manager.create(SeatVacancy, {
        seatMatrixId: prev.seatMatrixId,
        collegeCourseId: prev.collegeCourseId,
        roundNumber: round.roundNumber,
        admissionYear: round.academicYear,
        initializedBy: userId,
        lastUpdatedBy: userId,
        conversionLog: prev.conversionLog ? [...prev.conversionLog] : [],
        totalCapAvailable: prev.totalCapAvailable,
        totalPhysicalAvailable: prev.totalPhysicalAvailable,
      });

      // Carry forward remaining available & occupied (permanent/temporary held) counts
      for (const pair of QUOTA_COLUMN_PAIRS) {
        (next as any)[pair.availCol] = (prev as any)[pair.availCol];
        (next as any)[pair.allotCol] = (prev as any)[pair.allotCol];
      }

      if (applyDeReservation) {
        this.applySupplementaryDeReservation(next, round.roundNumber);
      }

      buffer.push(next);

      if (buffer.length >= this.BATCH_SIZE) {
        await manager.save(SeatVacancy, buffer);
        buffer.length = 0;
      }
    }

    if (buffer.length > 0) {
      await manager.save(SeatVacancy, buffer);
    }

    return prevVacancies.length;
  }

  // ── Prospectus De-Reservation Cascade (Supplementary Rounds) ──────────────

  private applySupplementaryDeReservation(
    vacancy: SeatVacancy,
    roundNumber: number,
  ): void {
    const logs: ConversionLogEntry[] = vacancy.conversionLog ?? [];
    const now = new Date().toISOString();

    const reservedCols: { key: keyof SeatVacancy; label: string }[] = [
      { key: 'scAvailable', label: 'sc' },
      { key: 'stAvailable', label: 'st' },
      { key: 'sebcEtbAvailable', label: 'sebc_etb' },
      { key: 'sebcMuAvailable', label: 'sebc_mu' },
      { key: 'sebcObhAvailable', label: 'sebc_obh' },
      { key: 'sebcLcAvailable', label: 'sebc_lc' },
      { key: 'sebcObxAvailable', label: 'sebc_obx' },
    ];

    for (const col of reservedCols) {
      const seats = Number(vacancy[col.key] ?? 0);
      if (seats > 0) {
        (vacancy[col.key] as number) = 0;
        vacancy.generalAvailable += seats;
        logs.push({
          round: roundNumber,
          fromQuota: col.label,
          toQuota: 'open',
          seatsConverted: seats,
          reason: `Unavailed ${col.label.toUpperCase()} seats converted to Open Merit for Round #${roundNumber}`,
          convertedAt: now,
        });
      }
    }

    vacancy.conversionLog = logs.length > 0 ? logs : null;
  }

  private recomputeTotals(vacancy: SeatVacancy): void {
    let capAvailable = 0;
    let physicalAvailable = 0;

    for (const pair of QUOTA_COLUMN_PAIRS) {
      const avail = Number((vacancy as any)[pair.availCol] ?? 0);
      physicalAvailable += avail;
      if (pair.isCap) {
        capAvailable += avail;
      }
    }

    vacancy.totalCapAvailable = capAvailable;
    vacancy.totalPhysicalAvailable = physicalAvailable;
  }
}
