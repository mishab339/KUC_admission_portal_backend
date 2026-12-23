import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '@/modules/allotment/entities/allotment-round.entity';

export async function lockReportingRound(
  manager: EntityManager,
  roundId: string,
) {
  const round = await manager.findOne(AllotmentRound, {
    where: { id: roundId },
    lock: { mode: 'pessimistic_write' },
  });
  if (!round) throw new NotFoundException('Allotment round not found');
  if (round.roundType === RoundType.TRIAL)
    throw new BadRequestException(
      'Trial allotments cannot be used for admission',
    );
  return round;
}

export function requireReportingWindow(
  round: AllotmentRound,
  now = new Date(),
) {
  if (
    round.status !== RoundStatus.REPORTING_OPEN ||
    !round.reportingStartDate ||
    !round.reportingEndDate ||
    now < round.reportingStartDate ||
    now >= round.reportingEndDate
  )
    throw new BadRequestException('Reporting is not open for this round');
}
