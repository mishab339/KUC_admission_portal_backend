import { SelectQueryBuilder } from 'typeorm';
import { CorrectionRequest } from '../entities/correction-request.entity';
import { CorrectionRequestMessage } from '../entities/correction-request-message.entity';
import { CorrectionRequestStatus as Status } from '../enums/correction-request.enum';

export const correctionQueues = ['unresolved', 'staff_action', 'staff_replied', 'resolved_today'];

export function applyCorrectionQueue(query: SelectQueryBuilder<CorrectionRequest>, queue: string) {
  query.andWhere("application.applicationType IN ('0','UG')");
  if (queue === 'resolved_today') {
    // Indian Standard Time has a fixed offset from UTC.
    const day = 86400000;
    const offset = 330 * 60000;
    const start = Math.floor((Date.now() + offset) / day) * day - offset;
    return query.andWhere('request.status IN (:...resolved)', {
      resolved: [Status.FIXED, Status.REJECTED, Status.CLOSED],
    }).andWhere('request.reviewedAt >= :start AND request.reviewedAt < :end', {
      start: new Date(start), end: new Date(start + day),
    });
  }
  query.andWhere('request.status IN (:...open)', { open: [Status.SUBMITTED, Status.UNDER_REVIEW] });
  if (queue === 'unresolved') return query;

  // A status transition alone is not a request for a student reply.
  const lastSender = query.subQuery().select('message.senderType')
    .from(CorrectionRequestMessage, 'message')
    .where('message.correctionRequestId = request.id')
    .andWhere('message.newStatus IS NULL')
    .orderBy('message.createdAt', 'DESC').addOrderBy('message.id', 'DESC')
    .limit(1).getQuery();
  return query.andWhere("COALESCE(" + lastSender + ", 'student') = :lastSender", {
    lastSender: queue === 'staff_replied' ? 'admin' : 'student',
  });
}
