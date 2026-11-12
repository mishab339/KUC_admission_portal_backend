import {
  AllotmentRound,
  RoundStatus,
} from '@/modules/allotment/entities/allotment-round.entity';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

@Injectable()
export class RoundVacancyService {
  private readonly logger = new Logger(RoundVacancyService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(AllotmentRound)
    private readonly roundRepo: Repository<AllotmentRound>,
  ) {}

  /**
   * 1. Initialize Round 1 Vacancies directly from the Locked Base Seat Matrix
   */

  // async initializeRoundOneVacancies(roundId: string) {
  //   const round = await this.roundRepo.findOne({ where: { id: roundId } });
  //   console.log(round);

  //   if (!round) throw new NotFoundException('Round not found');
  //   if (round.roundNumber !== 1) {
  //     throw new BadRequestException('This method is only for Round 1.');
  //   }

  //   return this.dataSource.transaction(async (manager) => {
  //     const baseMatrices = await manager.find(SeatMatrixTwo, {
  //       where: {
  //         academicYear: round.academicYear,
  //         status: SeatMatrixStatus.PUBLISHED,
  //       },
  //       relations: ['items'],
  //     });

  //     console.log(baseMatrices);

  //     if (baseMatrices.length === 0) {
  //       throw new BadRequestException(
  //         'No PUBLISHED Seat Matrices found to initialize round.',
  //       );
  //     }

  //     for (const base of baseMatrices) {
  //       const roundVacancy = manager.create(RoundSeatVacancy, {
  //         roundId: round.id,
  //         collegeCourseId: base.collegeCourseId,
  //         baseSeatMatrixId: base.id,
  //         sanctionedSeats: base.sanctionedIntake,
  //         openingVacancies:
  //           base.sanctionedIntake + base.totalSupernumerarySeats,
  //         allottedSeats: 0,
  //         confirmedAdmissions: 0,
  //         temporaryAdmissions: 0,
  //         closingVacancies:
  //           base.sanctionedIntake + base.totalSupernumerarySeats,
  //       });

  //       const savedHeader = await manager.save(RoundSeatVacancy, roundVacancy);

  //       const items = base.items.map((bItem) =>
  //         manager.create(RoundSeatVacancyItem, {
  //           roundSeatVacancyId: savedHeader.id,
  //           quotaCategory: bItem.quotaCategory,
  //           sanctionedSeats: bItem.allocatedSeats,
  //           openingVacancies: bItem.allocatedSeats, // 100% seats are initially open
  //           allottedSeats: 0,
  //           admittedSeats: 0,
  //           vacatedByUpwardShift: 0,
  //           forfeitedSeats: 0,
  //           convertedIn: 0,
  //           convertedOut: 0,
  //           closingVacancies: bItem.allocatedSeats,
  //           isSupernumerary: bItem.isSupernumerary,
  //         }),
  //       );
  //       await manager.save(RoundSeatVacancyItem, items);
  //     }

  //     round.status = RoundStatus.VACANCY_PREPARED;
  //     await manager.save(AllotmentRound, round);

  //     this.logger.log(
  //       `Initialized Round 1 vacancies for ${baseMatrices.length} courses.`,
  //     );
  //     return { success: true, coursesPrepared: baseMatrices.length };
  //   });
  // }

  /**
   * 2. Rollover to Next Round (Round N+1)
   * Computes Opening Vacancies based on:
   *  - Retained Admissions from Previous Round
   *  - Seats vacated by candidates who shifted UP to higher options
   *  - Forfeited/Non-reported seats
   */
  // async prepareNextRoundVacancies(
  //   previousRoundId: string,
  //   nextRoundId: string,
  //   applyDeReservation: boolean = false,
  // ) {
  //   const prevRound = await this.roundRepo.findOne({
  //     where: { id: previousRoundId },
  //   });
  //   const nextRound = await this.roundRepo.findOne({
  //     where: { id: nextRoundId },
  //   });

  //   console.log(prevRound);
  //   console.log(nextRound);

  //   if (!prevRound || !nextRound)
  //     throw new NotFoundException('Rounds not found');

  //   return this.dataSource.transaction(async (manager) => {
  //     const prevVacancies = await manager.find(RoundSeatVacancy, {
  //       where: { roundId: previousRoundId },
  //       relations: ['items'],
  //     });

  //     console.log(prevVacancies);

  //     for (const prev of prevVacancies) {
  //       // Calculate items for next round
  //       let nextRoundTotalOpening = 0;

  //       const nextItems = prev.items.map((prevItem) => {
  //         // Formula: Currently occupied seats = Admitted
  //         // Remaining seats available for next round = Sanctioned - Admitted + VacatedByUpwardShift + Forfeited
  //         let openingForNext =
  //           prevItem.sanctionedSeats -
  //           prevItem.admittedSeats +
  //           prevItem.vacatedByUpwardShift;
  //         // prevItem.forfeitedSeats;

  //         console.log(openingForNext, prevItem.sanctionedSeats);
  //         // Clamp to ensure non-negative
  //         openingForNext = Math.max(0, openingForNext);
  //         nextRoundTotalOpening += openingForNext;

  //         console.log(nextRoundTotalOpening);

  //         return {
  //           quotaCategory: prevItem.quotaCategory,
  //           sanctionedSeats: prevItem.sanctionedSeats,
  //           openingVacancies: openingForNext,
  //           isSupernumerary: prevItem.isSupernumerary,
  //         };
  //       });

  //       const nextVacancy = manager.create(RoundSeatVacancy, {
  //         roundId: nextRound.id,
  //         collegeCourseId: prev.collegeCourseId,
  //         baseSeatMatrixId: prev.baseSeatMatrixId,
  //         sanctionedSeats: prev.sanctionedSeats,
  //         openingVacancies: nextRoundTotalOpening,
  //         allottedSeats: 0,
  //         confirmedAdmissions: prev.confirmedAdmissions,
  //         temporaryAdmissions: 0,
  //         closingVacancies: nextRoundTotalOpening,
  //       });

  //       const savedHeader = await manager.save(RoundSeatVacancy, nextVacancy);

  //       const itemsToSave = nextItems.map((item) =>
  //         manager.create(RoundSeatVacancyItem, {
  //           roundSeatVacancyId: savedHeader.id,
  //           quotaCategory: item.quotaCategory,
  //           sanctionedSeats: item.sanctionedSeats,
  //           openingVacancies: item.openingVacancies,
  //           allottedSeats: 0,
  //           admittedSeats: 0,
  //           vacatedByUpwardShift: 0,
  //           forfeitedSeats: 0,
  //           convertedIn: 0,
  //           convertedOut: 0,
  //           closingVacancies: item.openingVacancies,
  //           isSupernumerary: item.isSupernumerary,
  //         }),
  //       );

  //       console.log(savedHeader);
  //       console.log(itemsToSave);

  //       const savedItem = await manager.save(RoundSeatVacancyItem, itemsToSave);

  //       if (applyDeReservation) {
  //       }
  //     }
  //     nextRound.status = RoundStatus.VACANCY_PREPARED;
  //     await manager.save(AllotmentRound, nextRound);
  //     return { success: true, processedCourses: prevVacancies.length };
  //   });
  // }

  /**
   * 3. Kannur University Quota De-reservation / Seat Conversion
   * Prospectus Section 4.1.1 (Pages 9-10):
   *   Rule 1: Unavailed SC -> ST and vice versa.
   *   Rule 2: Unavailed SEBC sub-quotas -> other SEBC categories.
   *   Rule 3: Remaining unfilled SC/ST/SEBC -> Open Quota.
   */
  // private async applyDeReservation(manager: any, roundSeatVacancyId: string) {
  //   const items: RoundSeatVacancyItem[] = await manager.find(
  //     RoundSeatVacancyItem,
  //     { where: { roundSeatVacancyId } },
  //   );

  //   const scItem = items.find(
  //     (i) => i.quotaCategory === SeatQuotaCategory.SCHEDULED_CASTE,
  //   );
  //   const stItem = items.find(
  //     (i) => i.quotaCategory === SeatQuotaCategory.SCHEDULED_TRIBE,
  //   );
  //   const openItem = items.find(
  //     (i) => i.quotaCategory === SeatQuotaCategory.OPEN_MERIT,
  //   );

  //   // Rule 1: Interchange SC and ST if one is empty
  //   if (scItem && stItem) {
  //     if (scItem.openingVacancies > 0 && stItem.openingVacancies === 0) {
  //       // SC has excess vacant seats that can support ST applicants in special round
  //     }
  //   }

  //   // Rule 2: Convert unclaimed reserved seats to Open Merit for Final Spot Round
  //   let seatsToTransferToOpen = 0;

  //   for (const item of items) {
  //     if (
  //       !item.isSupernumerary &&
  //       item.quotaCategory !== SeatQuotaCategory.OPEN_MERIT &&
  //       item.quotaCategory !== SeatQuotaCategory.MANAGEMENT_QUOTA &&
  //       item.openingVacancies > 0
  //     ) {
  //       const excess = item.openingVacancies;
  //       item.convertedOut += excess;
  //       item.openingVacancies = 0;
  //       item.closingVacancies = 0;
  //       seatsToTransferToOpen += excess;
  //       await manager.save(RoundSeatVacancyItem, item);
  //     }
  //   }

  //   if (openItem && seatsToTransferToOpen > 0) {
  //     openItem.convertedIn += seatsToTransferToOpen;
  //     openItem.openingVacancies += seatsToTransferToOpen;
  //     openItem.closingVacancies += seatsToTransferToOpen;
  //     await manager.save(RoundSeatVacancyItem, openItem);
  //     this.logger.log(
  //       `Converted ${seatsToTransferToOpen} unavailed quota seats to OPEN_MERIT in Vacancy ${roundSeatVacancyId}`,
  //     );
  //   }
  // }
}
