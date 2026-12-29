import {
  AdmissionPayment,
  AdmissionPaymentStatus,
} from '../entities/admission-payment.entity';
import { Not } from 'typeorm';
import { ConflictException } from '@nestjs/common';
import { EntityManager, In } from 'typeorm';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { User } from '@/modules/users/entities/user.entity';
import {
  Admission,
  AdmissionStatus,
  AdmissionType,
} from '../entities/admission.entity';

export async function lockAdmissionAccount(
  manager: EntityManager,
  userId: string,
) {
  await manager.findOneOrFail(User, {
    where: { id: userId },
    select: { id: true },
    lock: { mode: 'pessimistic_write' },
  });
}

export async function recordAdmission(
  manager: EntityManager,
  seat: Allotment,
  permanent: boolean,
  now: Date,
) {
  const userId = seat.application.userId;
  await lockAdmissionAccount(manager, userId);
  const existing = await manager.findOne(Admission, {
    where: {
      userId,
      status: In([
        AdmissionStatus.ACTIVE,
        AdmissionStatus.WITHDRAWAL_REQUESTED,
      ]),
    },
    lock: { mode: 'pessimistic_write' },
  });
  if (
    existing &&
    (existing.allotmentId !== seat.id ||
      existing.status !== AdmissionStatus.ACTIVE)
  )
    throw new ConflictException(
      'Resolve your existing admission before accepting another seat.',
    );
  if (seat.status === AllotmentStatus.TEMPORARY_ADMITTED) {
    if (
      !existing ||
      existing.admissionType !== AdmissionType.TEMPORARY ||
      !permanent
    )
      throw new ConflictException(
        'Temporary admission missing or inconsistent.',
      );
  } else if (existing)
    throw new ConflictException('This account already has an admission.');

  const admission =
    existing ??
    manager.create(Admission, {
      userId,
      applicationId: seat.applicationId,
      allotmentId: seat.id,
      collegeCourseId: seat.collegeCourseId,
      admittedQuota: seat.allottedQuota,
      verifiedBy: seat.collegeVerifiedBy,
      admissionDate: now,
      status: AdmissionStatus.ACTIVE,
    });
  admission.admissionType = permanent
    ? AdmissionType.PERMANENT
    : AdmissionType.TEMPORARY;
  admission.permanentAdmissionDate = permanent ? now : null;
  admission.admissionNumber = permanent
    ? 'UG-' + seat.application.applicationNumber
    : null;
  const saved = await manager.save(Admission, admission);
  const fee = await manager.findOne(AdmissionPayment, {
    where: { userId, status: Not(AdmissionPaymentStatus.FAILED) },
    lock: { mode: 'pessimistic_write' },
  });
  if (!fee)
    await manager.insert(AdmissionPayment, {
      userId,
      applicationId: seat.applicationId,
      allotmentId: seat.id,
      status: AdmissionPaymentStatus.DUE,
    });
  return saved;
}
