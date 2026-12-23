import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, In, Not } from 'typeorm';
import {
  Allotment,
  AllotmentStatus,
  getSeatQuota,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import {
  AllotmentRound,
  RoundStatus,
} from '@/modules/allotment/entities/allotment-round.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import {
  DefectMemo,
  DefectMemoStatus,
} from '@/modules/official-documents/entities/defect-memo.entity';
import { requireRecognitionCertificate } from '@/modules/official-documents/services/recognition-certificate.service';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { QUOTA_COLUMN_PAIRS } from '@/modules/seat-matrix/services/seat-vacancy.service';
import { AdmissionDecisionType } from '../dto/create-admission.dto';
import { lockReportingRound, requireReportingWindow } from './reporting-window';

const quotaColumns: Record<string, string> = {
  OPEN_MERIT: 'generalSeats',
  SC: 'scSeats',
  ST: 'stSeats',
  SEBC_ETB: 'sebcEtbSeats',
  SEBC_MU: 'sebcMuSeats',
  SEBC_LC: 'sebcLcSeats',
  SEBC_OBX: 'sebcObxSeats',
  SEBC_OBH: 'sebcObhSeats',
  EWS: 'ewsSeats',
  PWBD: 'pwbdSeats',
  COMMUNITY: 'communitySeats',
  MANAGEMENT: 'managementSeats',
  SPORTS: 'sportsSeats',
  TRANSGENDER: 'transgenderSeats',
  CHILDRENS_HOME: 'childrensHomeSeats',
};

export function releaseSeat(vacancy: SeatVacancy, allotment: Allotment) {
  const pair = QUOTA_COLUMN_PAIRS.find(
    (entry) => entry.matrixCol === quotaColumns[getSeatQuota(allotment)],
  );
  if (
    !pair ||
    vacancy.roundId !== allotment.roundId ||
    vacancy.collegeCourseId !== allotment.collegeCourseId ||
    !Number.isInteger(vacancy[pair.allotCol]) ||
    vacancy[pair.allotCol] < 1
  )
    throw new BadRequestException(
      'Cannot release seat. Check the round, quota and allotted count.',
    );
  vacancy[pair.allotCol]--;
  vacancy[pair.availCol]++;
  vacancy.totalCapAvailable = 0;
  vacancy.totalPhysicalAvailable = 0;
  for (const column of QUOTA_COLUMN_PAIRS) {
    const count = vacancy[column.availCol];
    if (!Number.isInteger(count) || count < 0)
      throw new BadRequestException('Invalid vacancy count');
    vacancy.totalPhysicalAvailable += count;
    if (column.isCap) vacancy.totalCapAvailable += count;
  }
}

@Injectable()
export class AdmissionDecisionService {
  constructor(private readonly dataSource: DataSource) {}

  openReporting(roundId: string) {
    return this.dataSource.transaction(async (manager) => {
      const round = await lockReportingRound(manager, roundId);
      if (round.status !== RoundStatus.ALLOTMENT_PUBLISHED)
        throw new BadRequestException(
          'Publish the allotment before opening reporting',
        );
      round.status = RoundStatus.REPORTING_OPEN;
      requireReportingWindow(round);
      return manager.save(AllotmentRound, round);
    });
  }

  private async loadAllotment(
    manager: EntityManager,
    roundId: string,
    applicationId: string,
    userId: string,
    college = false,
  ) {
    const allotment = await manager.findOne(Allotment, {
      where: { roundId, applicationId, isTrial: false },
      relations: college
        ? { collegeCourse: { college: true } }
        : { application: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!allotment) throw new NotFoundException('Allotment not found');
    const owner = college
      ? allotment.collegeCourse.college.userId
      : allotment.application.userId;
    if (!userId || owner !== userId) throw new ForbiddenException();
    return allotment;
  }

  private async requireClearDocuments(
    manager: EntityManager,
    allotment: Allotment,
  ) {
    const unresolved = await manager.findOne(DefectMemo, {
      where: {
        applicationId: allotment.applicationId,
        status: Not(DefectMemoStatus.VERIFIED_CLEARED),
      },
      lock: { mode: 'pessimistic_write' },
    });
    if (unresolved)
      throw new BadRequestException(
        'Resolve the document defect memo before admission',
      );
    await requireRecognitionCertificate(manager, allotment);
  }

  verifyDocuments(
    roundId: string,
    applicationId: string,
    userId: string,
    remarks?: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      requireReportingWindow(await lockReportingRound(manager, roundId));
      const allotment = await this.loadAllotment(
        manager,
        roundId,
        applicationId,
        userId,
        true,
      );
      if (allotment.status !== AllotmentStatus.ALLOTTED)
        throw new BadRequestException('Allotment is not awaiting admission');
      await this.requireClearDocuments(manager, allotment);
      const collegeVerifiedAt = new Date();
      await manager.update(Allotment, allotment.id, {
        collegeVerifiedAt,
        collegeVerifiedBy: userId,
        verificationRemarks: remarks ?? null,
      });
      return { collegeVerifiedAt };
    });
  }

  submitAdmissionDecision(
    roundId: string,
    applicationId: string,
    userId: string,
    decision: AdmissionDecisionType,
  ) {
    return this.dataSource.transaction(async (manager) => {
      requireReportingWindow(await lockReportingRound(manager, roundId));
      const allotment = await this.loadAllotment(
        manager,
        roundId,
        applicationId,
        userId,
      );
      const permanent = decision === AdmissionDecisionType.PERMANENT;
      if (!permanent && decision !== AdmissionDecisionType.TEMPORARY)
        throw new BadRequestException('Invalid admission decision');
      if (
        allotment.status !== AllotmentStatus.ALLOTTED &&
        !(permanent && allotment.status === AllotmentStatus.TEMPORARY_ADMITTED)
      )
        throw new BadRequestException('Cannot change this admission decision');
      if (!allotment.collegeVerifiedAt)
        throw new BadRequestException(
          'College document verification is required',
        );
      await this.requireClearDocuments(manager, allotment);
      if (!permanent && allotment.allottedPreferenceNumber === 1)
        throw new BadRequestException(
          'First preference requires permanent admission',
        );
      const status = permanent
        ? AllotmentStatus.PERMANENT_ADMITTED
        : AllotmentStatus.TEMPORARY_ADMITTED;
      const decisionSubmittedAt = new Date();
      await manager.update(Allotment, allotment.id, {
        status,
        decisionSubmittedAt,
      });
      return { status, decisionSubmittedAt };
    });
  }

  cancelHigherOptions(
    roundId: string,
    applicationId: string,
    userId: string,
    optionIds: string[],
  ) {
    return this.dataSource.transaction(async (manager) => {
      requireReportingWindow(await lockReportingRound(manager, roundId));
      const allotment = await this.loadAllotment(
        manager,
        roundId,
        applicationId,
        userId,
      );
      if (allotment.status !== AllotmentStatus.TEMPORARY_ADMITTED)
        throw new BadRequestException(
          'Only temporary admissions have higher options',
        );
      const options = await manager.find(ApplicantOption, {
        where: { applicationId, isActive: true, id: In(optionIds) },
      });
      if (
        !optionIds.length ||
        options.length !== optionIds.length ||
        options.some(
          (option) =>
            option.priorityNumber >= allotment.allottedPreferenceNumber,
        )
      )
        throw new BadRequestException(
          'Only your higher preferences can be cancelled',
        );
      const cancelledOptionIds = [
        ...new Set([...(allotment.cancelledOptionIds ?? []), ...optionIds]),
      ];
      await manager.update(Allotment, allotment.id, { cancelledOptionIds });
      return { cancelledOptionIds };
    });
  }

  requestReconsideration(
    roundId: string,
    applicationId: string,
    userId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const round = await lockReportingRound(manager, roundId);
      if (
        round.status !== RoundStatus.REPORTING_CLOSED &&
        round.status !== RoundStatus.COMPLETED
      )
        throw new BadRequestException('Reporting must close first');
      const allotment = await this.loadAllotment(
        manager,
        roundId,
        applicationId,
        userId,
      );
      if (allotment.status !== AllotmentStatus.REJECTED_VERIFICATION)
        throw new BadRequestException(
          'Only a document rejection can be reconsidered',
        );
      const reconsiderationRequestedAt =
        allotment.reconsiderationRequestedAt ?? new Date();
      await manager.update(Allotment, allotment.id, {
        reconsiderationRequestedAt,
      });
      return { reconsiderationRequestedAt };
    });
  }

  reconcileNonReportedCandidates(roundId: string) {
    return this.dataSource.transaction(async (manager) => {
      const round = await lockReportingRound(manager, roundId);
      if (
        round.status !== RoundStatus.REPORTING_OPEN ||
        !round.reportingEndDate ||
        new Date() < round.reportingEndDate
      )
        throw new BadRequestException(
          'Reporting must be open and its deadline must have passed',
        );
      const pending = await manager.find(Allotment, {
        where: {
          roundId,
          isTrial: false,
          status: In([
            AllotmentStatus.ALLOTTED,
            AllotmentStatus.REJECTED_VERIFICATION,
          ]),
        },
        order: { collegeCourseId: 'ASC' },
      });
      const vacancies = new Map<string, SeatVacancy>();
      let rejected = 0;
      for (const allotment of pending) {
        const defect = await manager.existsBy(DefectMemo, {
          applicationId: allotment.applicationId,
          status: Not(DefectMemoStatus.VERIFIED_CLEARED),
        });
        if (
          defect ||
          allotment.status === AllotmentStatus.REJECTED_VERIFICATION
        ) {
          allotment.status = AllotmentStatus.REJECTED_VERIFICATION;
          rejected++;
        } else allotment.status = AllotmentStatus.CANCELLED_NON_REPORTING;
        const { collegeCourseId } = allotment;
        let vacancy = vacancies.get(collegeCourseId);
        if (!vacancy) {
          vacancy = await manager.findOneOrFail(SeatVacancy, {
            where: { roundId, collegeCourseId },
            lock: { mode: 'pessimistic_write' },
          });
          vacancies.set(collegeCourseId, vacancy);
        }
        releaseSeat(vacancy, allotment);
      }
      await manager.save(SeatVacancy, [...vacancies.values()], { chunk: 200 });
      await manager.save(Allotment, pending, { chunk: 500 });
      round.status = RoundStatus.REPORTING_CLOSED;
      await manager.save(AllotmentRound, round);
      return {
        released: pending.length,
        rejected,
        nonReported: pending.length - rejected,
      };
    });
  }
}
