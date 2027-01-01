import { admissionsAreClosed } from './admission-closure';
import {
  WithdrawalRequest,
  pendingWithdrawal,
} from '@/modules/admission/entities/withdrawal-request.entity';
import { Admission, AdmissionStatus } from '../entities/admission.entity';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import {
  AllotmentRound,
  RoundType,
  RoundStatus,
} from '@/modules/allotment/entities/allotment-round.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { releaseSeat } from './seat-release';

import { randomUUID } from 'node:crypto';
import { ReviewWithdrawalDto } from '../dto/create-admission.dto';
import { ensureTransferCertificate } from '@/modules/official-documents/services/ensure-transfer-certificate';
import { TcReason } from '@/modules/official-documents/entities/transfer-certificate.entity';

import { ensureConductCertificate } from '@/modules/official-documents/services/ensure-conduct-certificate';
export type ExitSource = NonNullable<Allotment['admissionExit']>['source'];

export async function endAdmission(
  manager: EntityManager,
  allotmentId: string,
  actorId: string,
  source: ExitSource,
  reason: string,
  review?: ReviewWithdrawalDto,
) {
  if (!actorId || source === 'TRANSFER_CERTIFICATE') {
    throw new ForbiddenException();
  }
  if (
    source !== 'COLLEGE_APPROVAL' &&
    (typeof reason !== 'string' || !reason.trim() || reason.length > 1000)
  ) {
    throw new BadRequestException('Provide a reason of up to 1000 characters');
  }

  const closed = await admissionsAreClosed(manager);
  if (closed && source !== 'APPLICANT' && source !== 'COLLEGE_APPROVAL') {
    throw new ConflictException(
      'After closure, use the student withdrawal process',
    );
  }
  // Lock rounds before reading the current admission so vacancy rollover cannot race the release.
  const rounds = await manager
    .createQueryBuilder(AllotmentRound, 'round')
    .where('round.roundType <> :trial AND round.status <> :upcoming', {
      trial: RoundType.TRIAL,
      upcoming: RoundStatus.UPCOMING,
    })
    .orderBy('round.roundNumber', 'DESC')
    .setLock('pessimistic_write')
    .getMany();

  const admission = await manager.findOne(Allotment, {
    where: { id: allotmentId, isTrial: false },
    relations: { application: true, collegeCourse: { college: true } },
    lock: { mode: 'pessimistic_write' },
  });

  if (!admission) throw new NotFoundException('Admission not found');
  if (source === 'APPLICANT' && admission.application.userId !== actorId) {
    throw new ForbiddenException();
  }
  if (
    (source === 'COLLEGE' || source === 'COLLEGE_APPROVAL') &&
    admission.collegeCourse.college.userId !== actorId
  ) {
    throw new ForbiddenException();
  }
  const previousStatus = admission.status;
  if (
    admission.admissionExit ||
    ![
      AllotmentStatus.PERMANENT_ADMITTED,
      AllotmentStatus.TEMPORARY_ADMITTED,
    ].includes(previousStatus)
  ) {
    throw new ConflictException('Only an active admission can be ended');
  }
  const pending = await pendingWithdrawal(manager, allotmentId);
  if (pending && source === 'COLLEGE') {
    throw new ConflictException(
      'Review the pending student withdrawal request first',
    );
  }
  const awaitingReview = !!pending;
  async function updateAdmission(status: AdmissionStatus) {
    const expectedStatus = awaitingReview
      ? AdmissionStatus.WITHDRAWAL_REQUESTED
      : AdmissionStatus.ACTIVE;
    const ended =
      status === AdmissionStatus.WITHDRAWN ||
      status === AdmissionStatus.CANCELLED;
    const result = await manager.update(
      Admission,
      { allotmentId, status: expectedStatus },
      { status, endedAt: ended ? new Date() : null },
    );
    if (result.affected !== 1) {
      throw new ConflictException('Admission missing or inconsistent');
    }
  }
  const latest = await manager
    .createQueryBuilder(Allotment, 'seat')
    .innerJoin('seat.round', 'admissionRound')
    .where('seat.applicationId = :applicationId AND seat.isTrial = false', {
      applicationId: admission.applicationId,
    })
    .orderBy('admissionRound.roundNumber', 'DESC')
    .setLock('pessimistic_write')
    .getOne();
  if (latest?.id !== allotmentId) {
    throw new ConflictException(
      'Use the latest allotment for this application',
    );
  }

  if (source === 'APPLICANT') {
    if (pending) {
      throw new ConflictException(
        'Withdrawal is already awaiting college approval',
      );
    }
    const withdrawalRequest = {
      id: randomUUID(),
      status: 'WITHDRAWAL_REQUESTED' as const,
      reason: reason.trim(),
      requestedAt: new Date().toISOString(),
      requestedBy: actorId,
    };
    await updateAdmission(AdmissionStatus.WITHDRAWAL_REQUESTED);
    const enrolment = await manager.findOneByOrFail(Admission, { allotmentId });
    await manager.insert(WithdrawalRequest, {
      ...withdrawalRequest,
      requestedAt: new Date(withdrawalRequest.requestedAt),
      applicationId: admission.applicationId,
      allotmentId,
      originalAllotmentId: allotmentId,
      admissionId: enrolment.id,
      status: 'PENDING',
    });
    return { allotmentId, status: withdrawalRequest.status, withdrawalRequest };
  }

  if (source === 'COLLEGE_APPROVAL') {
    if (!pending || !review || review.requestId !== pending.id) {
      throw new ConflictException('No matching pending withdrawal');
    }
    if (typeof review.approve !== 'boolean') {
      throw new BadRequestException('Choose approve or reject');
    }
    if (!review.approve && !review.remarks?.trim()) {
      throw new BadRequestException('Explain why the request was rejected');
    }
    if (review.approve && review.duesCleared !== true) {
      throw new BadRequestException(
        'Confirm clearance of dues before approval',
      );
    }
    pending.reviewedBy = actorId;
    pending.reviewedAt = new Date();
    pending.remarks = review.remarks?.trim() ?? null;
    pending.duesCleared = review.duesCleared === true;
    pending.status = review.approve ? 'APPROVED' : 'REJECTED';
    if (!review.approve) {
      await updateAdmission(AdmissionStatus.ACTIVE);
      await manager.save(WithdrawalRequest, pending);
      return {
        allotmentId,
        status: previousStatus,
        withdrawalRequest: pending,
      };
    }
    reason = pending.reason;
  } else if (pending) {
    pending.status = 'CANCELLED';
    pending.reviewedBy = actorId;
    pending.reviewedAt = new Date();
  }
  const current = rounds.find(
    (round) => round.status !== RoundStatus.VACANCY_PREPARED,
  );
  const original = rounds.find((round) => round.id === admission.roundId);
  if (
    !original ||
    !current ||
    current.roundNumber < original.roundNumber ||
    current.status === RoundStatus.ALLOTMENT_RUNNING
  ) {
    throw new ConflictException('Cannot release a seat during allocation');
  }
  const affected = closed
    ? []
    : rounds.filter((round) => round.roundNumber >= current.roundNumber);
  const releasedRoundIds: string[] = [];
  for (const round of affected) {
    if (round.status === RoundStatus.VACANCY_PREPARED && round.spotStartsAt) {
      throw new ConflictException(
        'Spot vacancies are frozen until allocation finishes',
      );
    }
    const vacancy = await manager.findOne(SeatVacancy, {
      where: { roundId: round.id, collegeCourseId: admission.collegeCourseId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!vacancy) throw new ConflictException('Missing seat vacancy record');
    releaseSeat(vacancy, { ...admission, roundId: round.id });
    vacancy.lastUpdatedBy = actorId;
    await manager.save(SeatVacancy, vacancy);
    releasedRoundIds.push(round.id);
  }
  const status =
    source === 'COLLEGE' || source === 'ADMIN'
      ? AllotmentStatus.ADMISSION_CANCELLED
      : AllotmentStatus.WITHDRAWN;
  await updateAdmission(
    status === AllotmentStatus.WITHDRAWN
      ? AdmissionStatus.WITHDRAWN
      : AdmissionStatus.CANCELLED,
  );
  const admissionExit = {
    previousStatus,
    source,
    actorId,
    reason: reason.trim(),
    recordedAt: new Date().toISOString(),
    releasedRoundIds,
  };
  await manager.update(Allotment, allotmentId, {
    status,
    admissionExit,
  });
  if (pending) await manager.save(WithdrawalRequest, pending);
  const conductCertificate = await ensureConductCertificate(
    manager,
    allotmentId,
  );
  const certificate = await ensureTransferCertificate(
    manager,
    admission,
    TcReason.WITHDRAWAL,
    reason.trim(),
  );
  return {
    allotmentId,
    status,
    admissionExit,
    courseConductCertificateId: conductCertificate.id,
    courseConductCertificateStatus: conductCertificate.status,
    transferCertificateId: certificate.id,
    certificateStatus: certificate.status,
  };
}
