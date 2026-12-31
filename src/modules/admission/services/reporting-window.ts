import { MoreThan, Not } from 'typeorm';
import { requireWindow } from '@/modules/applications/services/application-state';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import { AllotmentQuotaType } from '@/modules/allotment/entities/allotment.gemini.entity';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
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

// Preview only. Mutations recheck the window with the round locked.
export async function documentReviewWindow(
  manager: EntityManager,
  roundId: string,
  quota: AllotmentQuotaType,
) {
  const round = await manager.findOneByOrFail(AllotmentRound, { id: roundId });
  try {
    const window = await requireSeatReportingWindow(manager, round, quota);
    return { blockedReason: null, endsAt: window.endsAt };
  } catch (error) {
    if (!(error instanceof BadRequestException || error instanceof ForbiddenException)) throw error;
    let blockedReason = 'Reporting is not open for this round.';
    if (error instanceof ForbiddenException)
      blockedReason = 'The late quota admission window is closed.';
    else if (round.status === RoundStatus.ALLOTMENT_PUBLISHED ||
      (round.reportingStartDate && new Date() < round.reportingStartDate))
      blockedReason = 'Reporting has not started.';
    else if (round.status === RoundStatus.REPORTING_CLOSED || round.status === RoundStatus.COMPLETED ||
      (round.reportingEndDate && new Date() >= round.reportingEndDate))
      blockedReason = 'Reporting has ended for this round.';
    return { blockedReason, endsAt: null };
  }
}

// College selections can continue after the last CAP reporting deadline.
// Never change an older vacancy balance once another real round exists.
export async function requireSeatReportingWindow(
  manager: EntityManager,
  round: AllotmentRound,
  quota: AllotmentQuotaType,
) {
  const collegeQuota = [AllotmentQuotaType.MANAGEMENT, AllotmentQuotaType.COMMUNITY, AllotmentQuotaType.SPORTS].includes(quota);
  if (!collegeQuota || round.status === RoundStatus.REPORTING_OPEN) {
    requireReportingWindow(round);
    return { startsAt: round.reportingStartDate, endsAt: round.reportingEndDate };
  }
  if (![RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED].includes(round.status) ||
      await manager.existsBy(AllotmentRound, {
        roundNumber: MoreThan(round.roundNumber), roundType: Not(RoundType.TRIAL),
      }))
    throw new BadRequestException('Use the latest completed round for late college admissions');
  const window = await requireWindow(manager, WindowType.ADMISSION);
  return { startsAt: window.startsAt, endsAt: window.endsAt };
}
