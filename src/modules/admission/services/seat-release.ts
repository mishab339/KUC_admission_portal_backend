import { BadRequestException } from '@nestjs/common';
import {
  Allotment,
  getSeatQuota,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { QUOTA_COLUMN_PAIRS } from '@/modules/seat-matrix/services/seat-vacancy.service';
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

export function releaseSeat(
  vacancy: SeatVacancy,
  allotment: Pick<
    Allotment,
    'roundId' | 'collegeCourseId' | 'allottedQuota' | 'convertedFromQuota'
  >,
) {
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
