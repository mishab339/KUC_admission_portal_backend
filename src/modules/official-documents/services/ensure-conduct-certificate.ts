import { EntityManager, Not } from 'typeorm';
import {
  CourseConductCertificate,
  ConductCertificateStatus,
} from '../entities/course-conduct-certificate.entity';

// The caller holds the allotment lock.
export async function ensureConductCertificate(
  manager: EntityManager,
  allotmentId: string,
) {
  const existing = await manager.findOne(CourseConductCertificate, {
    where: { allotmentId, status: Not(ConductCertificateStatus.REVOKED) },
    lock: { mode: 'pessimistic_write' },
  });
  if (existing) return existing;
  return manager.save(
    CourseConductCertificate,
    manager.create(CourseConductCertificate, {
      allotmentId,
      status: ConductCertificateStatus.REQUESTED,
    }),
  );
}
