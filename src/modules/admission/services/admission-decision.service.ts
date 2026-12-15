import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

export enum AdmissionDecisionType {
  TEMPORARY = 'TEMPORARY',
  PERMANENT = 'PERMANENT',
}

@Injectable()
export class AdmissionDecisionService {
  private readonly logger = new Logger(AdmissionDecisionService.name);
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Allotment)
    private readonly allotmentRepo: Repository<Allotment>,
    @InjectRepository(ApplicantOption)
    private readonly optionRepo: Repository<ApplicantOption>,
  ) {}

  /**
   * Student confirms Temporary or Permanent admission during reporting window
   */
  async submitAdmissionDecision(
    applicationId: string,
    roundId: string,
    decision: AdmissionDecisionType,
    feeTransactionId: string,
  ): Promise<Allotment> {
    return this.dataSource.transaction(async (manager) => {
      // 1. Verify Allotment Record
      const allotment = await manager.findOne(Allotment, {
        where: { applicationId, roundId },
      });

      if (!allotment) {
        throw new NotFoundException(
          'No allotment found for this student in the specified round',
        );
      }

      if (allotment.status !== AllotmentStatus.ALLOTTED) {
        throw new BadRequestException(
          `Cannot update admission decision: Current status is ${allotment.status}`,
        );
      }

      // First choice rule: A candidate allotted 1st preference MUST take PERMANENT admission
      if (
        allotment.allottedPreferenceNumber === 1 &&
        decision === AdmissionDecisionType.TEMPORARY
      ) {
        throw new BadRequestException(
          'Candidates allotted their First Preference cannot take Temporary Admission. You must take Permanent Admission.',
        );
      }

      // 2. Process Decisions
      if (decision === AdmissionDecisionType.TEMPORARY) {
        allotment.status = AllotmentStatus.TEMPORARY_ADMITTED;
        allotment.feeTransactionId = feeTransactionId;
        allotment.feePaidAt = new Date();
        allotment.decisionSubmittedAt = new Date();

        // RULE: Deactivate all options LOWER than the allotted preference
        // Keep options strictly higher (e.g. 1, 2, 3) active for Round N+1 upward float
        await manager
          .createQueryBuilder()
          .update(ApplicantOption)
          .set({ isActive: false })
          .where('application_id = :applicationId', { applicationId })
          .andWhere('priority_number > :allottedPreferenceNumber', {
            allottedPreferenceNumber: allotment.allottedPreferenceNumber,
          })
          .execute();

        this.logger.log(
          `Candidate ${applicationId} took TEMPORARY admission on option #${allotment.allottedPreferenceNumber}. Lower options pruned.`,
        );
      } else {
        // PERMANENT ADMISSION
        allotment.status = AllotmentStatus.PERMANENT_ADMITTED;
        allotment.feeTransactionId = feeTransactionId;
        allotment.feePaidAt = new Date();
        allotment.decisionSubmittedAt = new Date();

        // RULE: Deactivate ALL other options. Candidate is finished with CAP.
        await manager
          .createQueryBuilder()
          .update(ApplicantOption)
          .set({ isActive: false })
          .where('application_id = :applicationId', { applicationId })
          .andWhere('id != :optionId', {
            optionId: allotment.applicantOptionId,
          })
          .execute();

        this.logger.log(
          `Candidate ${applicationId} confirmed PERMANENT admission. All alternative options deactivated.`,
        );
      }

      return manager.save(Allotment, allotment);
    });
  }

  /**
   * Called by Admin when Reporting Window closes:
   * Forfeits candidates who failed to report or pay fee. Releases their seats for next round.
   */

  async reconcileNonReportedCandidates(roundId: string) {
    return this.dataSource.transaction(async (manager) => {
      // Find all candidates whose status remains 'ALLOTTED' after the deadline
      const nonReported = await manager.find(Allotment, {
        where: { roundId, status: AllotmentStatus.ALLOTTED },
      });

      this.logger.log(
        `Found ${nonReported.length} non-reported candidates in round ${roundId}. Cancelling...`,
      );

      for (const applicant of nonReported) {
        applicant.status = AllotmentStatus.CANCELLED_NON_REPORTING;
        await manager.save(Allotment, applicant);

        // Deactivate ALL options: Prospectus Clause 10.1 eliminates non-reported candidates from further regular rounds
        await manager.update(
          ApplicantOption,
          { applicationId: applicant.applicationId },
          { isActive: false },
        );

        // Release the seat back to the vacancy matrix
        await this.releaseSeatToVacancy(manager, applicant);
      }
    });
  }

  private async releaseSeatToVacancy(
    manager: EntityManager,
    allotment: Allotment,
  ) {
    const vacancy = await manager.findOne(SeatVacancy, {
      where: { collegeCourseId: allotment.collegeCourseId },
    });

    if (!vacancy) return;

    // Increment available counter and decrement allotted counter for the specific quota
    switch (allotment.allottedQuota) {
      case 'OPEN_MERIT':
        vacancy.generalAvailable++;
        vacancy.generalAvailable = Math.max(0, vacancy.generalAllotted - 1);
        break;
      case 'SC':
        vacancy.scAvailable++;
        vacancy.scAllotted = Math.max(0, vacancy.scAllotted - 1);
        break;
      case 'ST':
        vacancy.stAvailable++;
        vacancy.stAllotted = Math.max(0, vacancy.stAllotted - 1);
        break;
      case 'SEBC_ETB':
        vacancy.sebcEtbAvailable++;
        vacancy.sebcEtbAllotted = Math.max(0, vacancy.sebcEtbAllotted - 1);
        break;
      case 'SEBC_MU':
        vacancy.sebcMuAvailable++;
        vacancy.sebcMuAllotted = Math.max(0, vacancy.sebcMuAllotted - 1);
        break;
      case 'EWS':
        vacancy.ewsAvailable++;
        vacancy.ewsAllotted = Math.max(0, vacancy.ewsAllotted - 1);
        break;
      default:
        vacancy.generalAvailable++;
        vacancy.generalAllotted = Math.max(0, vacancy.generalAllotted - 1);
        break;
    }

    vacancy.totalCapAvailable++;
    await manager.save(SeatVacancy, vacancy);
  }
}
