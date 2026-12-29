import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import {
  BadRequestException,
  Injectable,
  ConflictException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '../entities/allotment-round.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { SpotAdmissionWindowDto } from '../dto/spot-admission.dto';

import { ForbiddenException } from '@nestjs/common';
import { SpotAttendance } from '../entities/spot-attendance.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { GeneralRankList } from '@/modules/rank-lists/entities/general-rank-list.entity';
import { RankListRunStatus } from '@/modules/rank-lists/enums/rank-list-status.enum';
import {
  Allotment,
  AllotmentStatus,
} from '../entities/allotment.gemini.entity';
import {
  DefectMemo,
  DefectMemoStatus,
} from '@/modules/official-documents/entities/defect-memo.entity';

function eligibleSpotCandidates(manager: EntityManager) {
  return manager
    .createQueryBuilder(GeneralRankList, 'ranking')
    .innerJoin(
      'ranking.rankListRun',
      'rankRun',
      'rankRun.status = :approved AND rankRun.approvedBy IS NOT NULL AND rankRun.collegeCourseId = ranking.collegeCourseId',
      { approved: RankListRunStatus.COMPLETED },
    )
    .innerJoin(
      Application,
      'application',
      'application.id = ranking.applicationId',
    )
    .innerJoin(
      CollegeCourse,
      'offering',
      'offering.id = ranking.collegeCourseId AND offering.isActive = true',
    )
    .innerJoin(
      ApplicantOption,
      'choice',
      'choice.applicationId = ranking.applicationId AND choice.collegeCourseId = ranking.collegeCourseId AND choice.isActive = true',
    )
    .leftJoin(
      Allotment,
      'prior',
      'prior.applicationId = ranking.applicationId AND prior.isTrial = false AND (prior.status IN (:...blocked) OR (prior.status = :rejected AND prior.reconsiderationRequestedAt IS NULL))',
      {
        blocked: [AllotmentStatus.PERMANENT_ADMITTED, AllotmentStatus.ALLOTTED, AllotmentStatus.WITHDRAWN, AllotmentStatus.ADMISSION_CANCELLED],
        rejected: AllotmentStatus.REJECTED_VERIFICATION,
      },
    )
    .leftJoin(
      DefectMemo,
      'memo',
      'memo.applicationId = ranking.applicationId AND memo.status <> :cleared',
      { cleared: DefectMemoStatus.VERIFIED_CLEARED },
    )
    .where('application.status IN (:...statuses)', {
      statuses: ['1', '2', 'SUBMITTED', 'VERIFIED'],
    })
    .andWhere('prior.id IS NULL AND memo.id IS NULL');
}

function attendanceList(manager: EntityManager, roundId: string) {
  return eligibleSpotCandidates(manager)
    .innerJoin(
      SpotAttendance,
      'attendance',
      'attendance.applicationId = ranking.applicationId AND attendance.collegeCourseId = ranking.collegeCourseId AND attendance.rankListRunId = ranking.rankListRunId AND attendance.roundId = :roundId AND attendance.present = true',
      { roundId },
    )
    .select('ranking.applicationId', 'applicationId')
    .addSelect('ranking.collegeCourseId', 'collegeCourseId');
}

export async function confirmedSpotChoices(
  manager: EntityManager,
  roundId: string,
  academicYear: string,
) {
  const entries = await manager.find(SpotAttendance, {
    where: { roundId, present: true },
  });
  if (!entries.length || entries.some((entry) => !entry.confirmedBy))
    throw new ConflictException(
      'College staff must confirm all participating merit lists',
    );
  const eligible = await attendanceList(manager, roundId)
    .innerJoin(
      SeatVacancy,
      'vacancy',
      'vacancy.roundId = :roundId AND vacancy.collegeCourseId = ranking.collegeCourseId AND vacancy.academicYear = :academicYear',
      { roundId, academicYear },
    )
    .getRawMany<{ applicationId: string; collegeCourseId: string }>();
  if (eligible.length !== entries.length)
    throw new ConflictException(
      'Attendance, eligibility or approved rankings changed. Review the spot round.',
    );
  return new Set(
    eligible.map((entry) => entry.applicationId + ':' + entry.collegeCourseId),
  );
}

export function requireClosedSpotWindow(round: AllotmentRound) {
  if (
    !round.spotStartsAt ||
    !round.spotEndsAt ||
    round.spotEndsAt.getTime() > Date.now()
  )
    throw new ConflictException(
      'Complete spot registration before running this round',
    );
}

@Injectable()
export class SpotAdmissionService {
  constructor(private readonly dataSource: DataSource) {}
  private async getPreparedRound(manager: EntityManager, roundId: string) {
    const round = await manager.findOne(AllotmentRound, {
      where: { id: roundId },
      lock: { mode: 'pessimistic_write' },
    });
    if (
      !round ||
      round.roundType !== RoundType.SPOT_ADMISSION ||
      round.status !== RoundStatus.VACANCY_PREPARED
    )
      throw new BadRequestException(
        'Select a spot round with prepared vacancies',
      );
    return round;
  }

  private async requireOwnCourse(
    manager: EntityManager,
    collegeCourseId: string,
    userId: string,
  ) {
    if (
      !userId ||
      !(await manager.exists(CollegeCourse, {
        where: { id: collegeCourseId, isActive: true, college: { userId } },
      }))
    )
      throw new ForbiddenException('Select an active course at your college');
  }

  async markAttendance(
    roundId: string,
    collegeCourseId: string,
    applicationId: string,
    userId: string,
    present: boolean,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const round = await this.getPreparedRound(manager, roundId);
      await this.requireOwnCourse(manager, collegeCourseId, userId);
      if (
        !round.spotStartsAt ||
        !round.spotEndsAt ||
        round.spotStartsAt.getTime() > Date.now() ||
        round.spotEndsAt.getTime() <= Date.now()
      )
        throw new ConflictException('Spot attendance is closed');
      const key = { roundId, collegeCourseId, applicationId };
      if (typeof present !== 'boolean')
        throw new BadRequestException('Attendance must be true or false');
      if (!present) {
        await manager.update(SpotAttendance, key, {
          present: false,
          markedBy: userId,
          markedAt: new Date(),
        });
        return { ...key, present: false };
      }
      const vacancy = await this.listVacancies(
        manager,
        roundId,
        collegeCourseId,
      );
      if (!vacancy.length)
        throw new ConflictException('No published vacancy for this course');
      const ranking = await eligibleSpotCandidates(manager)
        .andWhere(
          'ranking.applicationId = :applicationId AND ranking.collegeCourseId = :collegeCourseId',
          { applicationId, collegeCourseId },
        )
        .getOne();
      if (!ranking)
        throw new BadRequestException(
          'An eligible application with an active ranked option is required',
        );
      await manager.save(SpotAttendance, {
        ...key,
        rankListRunId: ranking.rankListRunId,
        markedBy: userId,
        markedAt: new Date(),
        present: true,
      });
      return { ...key, present: true, rank: ranking.rankGeneral };
    });
  }

  async collegeMeritList(
    roundId: string,
    collegeCourseId: string,
    userId: string,
    confirm: boolean,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const round = await this.getPreparedRound(manager, roundId);
      await this.requireOwnCourse(manager, collegeCourseId, userId);
      const candidates = await attendanceList(manager, roundId)
        .andWhere('ranking.collegeCourseId = :collegeCourseId', {
          collegeCourseId,
        })
        .addSelect('ranking.rankGeneral', 'rank')
        .addSelect('ranking.studentName', 'studentName')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .orderBy('ranking.rankGeneral', 'ASC')
        .getRawMany();
      const where = { roundId, collegeCourseId, present: true };
      const attendance = await manager.find(SpotAttendance, { where });
      if (confirm) {
        requireClosedSpotWindow(round);
        if (!candidates.length || attendance.length !== candidates.length)
          throw new ConflictException(
            'Check attendance and current approved rankings before confirming',
          );
        if (!attendance.every((row) => row.confirmedBy))
          await manager.update(SpotAttendance, where, {
            confirmedBy: userId,
            confirmedAt: new Date(),
          });
      }
      return {
        candidates,
        confirmed:
          confirm ||
          (attendance.length > 0 && attendance.every((row) => row.confirmedBy)),
        ineligibleCount: attendance.length - candidates.length,
      };
    });
  }

  async publishWindow(roundId: string, dates: SpotAdmissionWindowDto) {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const round = await this.getPreparedRound(manager, roundId);
      const startsAt = new Date(dates.startsAt);
      const endsAt = new Date(dates.endsAt);
      if (
        !(startsAt < endsAt && endsAt.getTime() > Date.now()) ||
        (round.reportingStartDate && endsAt > round.reportingStartDate)
      )
        throw new BadRequestException(
          'Choose a valid spot window ending before reporting',
        );
      if (round.spotStartsAt && round.spotStartsAt.getTime() <= Date.now())
        throw new ConflictException('This spot window has already started');
      const vacancies = await this.listVacancies(manager, roundId);
      if (!vacancies.length)
        throw new BadRequestException('No eligible vacancies to publish');
      await manager.update(AllotmentRound, roundId, {
        spotStartsAt: startsAt,
        spotEndsAt: endsAt,
      });
      return { roundId, startsAt, endsAt };
    });
  }

  private async listVacancies(
    manager: EntityManager,
    roundId: string,
    collegeCourseId?: string,
  ) {
    const rows = await manager.find(SeatVacancy, {
      where: { roundId, ...(collegeCourseId ? { collegeCourseId } : {}) },
      select: {
        collegeCourseId: true,
        academicYear: true,
        generalAvailable: true,
        scAvailable: true,
        stAvailable: true,
        sebcEtbAvailable: true,
        sebcMuAvailable: true,
        sebcObhAvailable: true,
        sebcLcAvailable: true,
        sebcObxAvailable: true,
        ewsAvailable: true,
        pwbdAvailable: true,
      },
    });
    return rows.filter(({ collegeCourseId, academicYear, ...counts }) =>
      Object.values(counts).some((count) => Number(count) > 0),
    );
  }

  async vacancies(roundId: string) {
    return this.dataSource.transaction(async (manager) => {
      const round = await this.getPreparedRound(manager, roundId);
      if (
        !round.spotStartsAt ||
        !round.spotEndsAt ||
        round.spotStartsAt.getTime() > Date.now() ||
        round.spotEndsAt.getTime() <= Date.now()
      )
        throw new ConflictException('Spot registration is not open');
      return {
        roundId,
        startsAt: round.spotStartsAt,
        endsAt: round.spotEndsAt,
        vacancies: await this.listVacancies(manager, roundId),
      };
    });
  }
}
