import { certificateAdmissionDate } from './certificate-date';
import { EntityManager, Not } from 'typeorm';
import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import {
  TransferCertificate,
  TcReason,
  TcStatus,
} from '../entities/transfer-certificate.entity';

// Call only while holding the admission row lock.
export async function ensureTransferCertificate(
  manager: EntityManager,
  admission: Allotment,
  reason: TcReason,
  reasonDetails?: string | null,
) {
  const existing = await manager.findOne(TransferCertificate, {
    where: {
      allotmentId: admission.id,
      status: Not(TcStatus.REVOKED),
      isDuplicate: false,
    },
    lock: { mode: 'pessimistic_write' },
  });
  if (existing) {
    if (
      existing.status !== TcStatus.ISSUED &&
      reason === TcReason.WITHDRAWAL &&
      existing.reason !== reason
    ) {
      existing.reason = reason;
      existing.reasonDetails = reasonDetails ?? null;
      existing.status = TcStatus.REQUESTED;
      return manager.save(TransferCertificate, existing);
    }
    return existing;
  }
  return manager.save(
    TransferCertificate,
    manager.create(TransferCertificate, {
      applicationId: admission.applicationId,
      allotmentId: admission.id,
      collegeId: admission.collegeCourse.collegeId,
      courseId: admission.collegeCourse.courseId,
      status: TcStatus.REQUESTED,
      reason,
      reasonDetails: reasonDetails ?? null,
      dateOfAdmission: await certificateAdmissionDate(manager, admission),
      duesCleared: false,
      isDuplicate: false,
    }),
  );
}
