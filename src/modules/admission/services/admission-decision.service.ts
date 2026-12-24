import { Admission, AdmissionStatus } from '../entities/admission.entity';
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

import {
  AdmissionDecisionType,
  ReviewWithdrawalDto,
} from '../dto/create-admission.dto';
import { lockReportingRound, requireReportingWindow } from './reporting-window';

import { releaseSeat } from './seat-release';
export { releaseSeat } from './seat-release';

import { endAdmission, type ExitSource } from './admission-exit';

import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  TransferCertificate,
  TcStatus,
} from '@/modules/official-documents/entities/transfer-certificate.entity';

import {
  CourseConductCertificate,
  ConductCertificateStatus,
} from '@/modules/official-documents/entities/course-conduct-certificate.entity';
@Injectable()
export class AdmissionDecisionService {
  constructor(private readonly dataSource: DataSource) {}

  endAdmission(
    allotmentId: string,
    userId: string,
    source: ExitSource,
    reason: string,
  ) {
    return this.dataSource.transaction((manager) =>
      endAdmission(manager, allotmentId, userId, source, reason),
    );
  }

  async withdrawalStatus(allotmentId: string, userId: string, role: UserRole) {
    if (!userId) throw new ForbiddenException();
    const admission = await this.dataSource.manager.findOne(Allotment, {
      where: { id: allotmentId, isTrial: false },
      relations: { application: true, collegeCourse: { college: true } },
    });
    if (!admission) throw new NotFoundException('Admission not found');
    if (
      role !== UserRole.ADMIN &&
      !(
        role === UserRole.APPLICANT && admission.application.userId === userId
      ) &&
      !(
        role === UserRole.COLLEGE &&
        admission.collegeCourse.college.userId === userId
      )
    )
      throw new ForbiddenException();
    const certificate = await this.dataSource.manager.findOne(
      TransferCertificate,
      {
        where: {
          allotmentId,
          isDuplicate: false,
          status: Not(TcStatus.REVOKED),
        },
        select: { id: true, status: true, issuedAt: true },
      },
    );
    const request = admission.withdrawalRequest;
    return {
      allotmentId,
      admissionStatus: admission.status,
      request: request
        ? {
            id: request.id,
            status: request.status,
            reason: request.reason,
            requestedAt: request.requestedAt,
            reviewedAt: request.reviewedAt,
            remarks: request.remarks,
          }
        : null,
      certificate,
      courseConductCertificate: await this.dataSource.manager.findOne(
        CourseConductCertificate,
        {
          where: { allotmentId, status: Not(ConductCertificateStatus.REVOKED) },
          select: {
            id: true,
            status: true,
            certificateNumber: true,
            issuedAt: true,
          },
        },
      ),
    };
  }

  pendingWithdrawals(userId: string) {
    if (!userId) throw new ForbiddenException();
    return this.dataSource
      .getRepository(Allotment)
      .createQueryBuilder('seat')
      .innerJoin('seat.collegeCourse', 'offering')
      .innerJoin('offering.college', 'college')
      .where('college.userId = :userId', { userId })
      .andWhere(
        "JSON_UNQUOTE(JSON_EXTRACT(seat.withdrawal_request, '$.status')) = 'WITHDRAWAL_REQUESTED'",
      )
      .andWhere('seat.isTrial = false')
      .select([
        'seat.id',
        'seat.applicationId',
        'seat.collegeCourseId',
        'seat.status',
        'seat.withdrawalRequest',
      ])
      .getMany();
  }

  reviewWithdrawal(
    allotmentId: string,
    userId: string,
    review: ReviewWithdrawalDto,
  ) {
    return this.dataSource.transaction((manager) =>
      endAdmission(
        manager,
        allotmentId,
        userId,
        'COLLEGE_APPROVAL',
        '',
        review,
      ),
    );
  }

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
      if (!permanent) return { status, decisionSubmittedAt };
      if (allotment.withdrawalRequest?.status === 'WITHDRAWAL_REQUESTED')
        throw new BadRequestException(
          'Resolve the withdrawal request before confirming permanent admission',
        );
      const admissionNumber = 'UG-' + allotment.application.applicationNumber;
      const admission = await manager.save(
        Admission,
        manager.create(Admission, {
          applicationId: allotment.applicationId,
          allotmentId: allotment.id,
          collegeCourseId: allotment.collegeCourseId,
          admittedQuota: allotment.allottedQuota,
          verifiedBy: allotment.collegeVerifiedBy,
          admissionDate: decisionSubmittedAt,
          admissionNumber,
          status: AdmissionStatus.ACTIVE,
        }),
      );
      return {
        status,
        decisionSubmittedAt,
        admissionId: admission.id,
        admissionNumber,
      };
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
