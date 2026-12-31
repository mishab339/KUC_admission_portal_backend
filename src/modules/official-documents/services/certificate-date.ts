import { EntityManager } from 'typeorm';
import { Admission } from '@/modules/admission/entities/admission.entity';
import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';

const indiaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' });

export function certificateDate(value: Date | string) {
  return indiaDate.format(new Date(value));
}

export async function certificateAdmissionDate(manager: EntityManager, seat: Allotment) {
  const admission = await manager.findOne(Admission, {
    where: { allotmentId: seat.id, applicationId: seat.applicationId },
    select: { admissionDate: true },
  });
  // Older allotments may predate the admission register.
  return certificateDate(admission?.admissionDate ?? seat.decisionSubmittedAt ?? seat.createdAt);
}
