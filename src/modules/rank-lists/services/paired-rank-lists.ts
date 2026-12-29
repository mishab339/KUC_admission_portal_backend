import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { GeneralRankListRun } from '../entities/general-rank-list-run.entity';
import { CategoryRankListRun } from '../entities/category-rank-list-run.entity';
import { GeneralRankList } from '../entities/general-rank-list.entity';
import { CategoryRankList } from '../entities/category-rank-list.entity';
import { RankListRunStatus as Status } from '../enums/rank-list-status.enum';
import {
  checkPendingCorrections,
  checkCompletedIndices,
  saveRankings,
  checkStoredRankings,
} from './ranking-inputs';

async function lockOffering(manager: EntityManager, collegeCourseId: string) {
  await requireOpenAdmissions(manager);
  const offering = await manager.findOne(CollegeCourse, {
    where: { id: collegeCourseId, isActive: true },
    select: { id: true },
    lock: { mode: 'pessimistic_write', onLocked: 'nowait' },
  });

  if (!offering) throw new NotFoundException('Active college course not found');
}

const runTables = [GeneralRankListRun, CategoryRankListRun];

export async function generateRankLists(
  dataSource: DataSource,
  collegeCourseId: string,
  triggeredBy: string | null,
  reason = 'initial',
) {
  const id = randomUUID();
  const startedAt = new Date();
  const details = { id, collegeCourseId, triggeredBy, reason, startedAt };
  try {
    return await dataSource.transaction('REPEATABLE READ', async (manager) => {
      await lockOffering(manager, collegeCourseId);
      await checkPendingCorrections(manager);
      await checkCompletedIndices(manager, collegeCourseId);

      for (const table of runTables) {
        await manager.update(
          table,
          { collegeCourseId, status: Status.PENDING },
          { status: Status.SUPERSEDED },
        );
        await manager.insert(table, {
          ...details,
          status: Status.PENDING,
        });
      }

      const summary = await saveRankings(manager, collegeCourseId, id);

      for (const table of runTables) {
        await manager.update(
          table,
          { id, status: Status.PENDING },
          { totalCandidates: summary.totalCandidates },
        );
      }

      return {
        runId: id,
        rankListRunId: id,
        categoryRankListRunId: id,
        status: Status.PENDING,
        ...summary,
      };
    });
  } catch (error) {
    if ((error as { code?: string }).code === 'ER_LOCK_NOWAIT')
      throw new ConflictException(
        'Rank list generation or approval already in progress',
      );

    if (!(error instanceof NotFoundException)) {
      const failure = {
        ...details,
        status: Status.FAILED,
        errorMessage:
          error instanceof ConflictException
            ? error.message
            : 'Rank generation failed',
      };
      await dataSource
        .transaction(async (manager) => {
          for (const table of runTables) await manager.insert(table, failure);
        })
        .catch(() => undefined);
    }
    throw error;
  }
}

async function findMatchingRun(manager: EntityManager, runId: string) {
  const run = await manager.findOneBy(GeneralRankListRun, { id: runId });
  if (
    !run ||
    !(await manager.existsBy(CategoryRankListRun, {
      id: runId,
      collegeCourseId: run.collegeCourseId,
      status: run.status,
      totalCandidates: run.totalCandidates ?? 0,
      ...(run.approvedBy ? { approvedBy: run.approvedBy } : {}),
    }))
  )
    throw new NotFoundException('Matching rank lists not found');
  return run;
}

export async function readRankLists(manager: EntityManager, runId: string) {
  const run = await findMatchingRun(manager, runId);
  const general = await manager.find(GeneralRankList, {
    where: { rankListRunId: runId },
    order: { rankGeneral: 'ASC' },
  });
  const categories = await manager.find(CategoryRankList, {
    where: { categoryRankListRunId: runId },
    order: { reservationCategoryId: 'ASC', categoryRank: 'ASC' },
  });
  const pwbdMerit = general.filter((row) => row.pwdStatus);
  let pwbdRank = 0;
  const pwbd = pwbdMerit.map((entry, index) => {
    if (entry.rankGeneral !== pwbdMerit[index - 1]?.rankGeneral)
      pwbdRank = index + 1;
    return {
      applicationId: entry.applicationId,
      rankGeneral: entry.rankGeneral,
      pwbdRank,
    };
  });
  return {
    run,
    pwbd,
    general,
    categories,
    unresolvedTies: general.filter(
      (row, index) =>
        row.rankGeneral === general[index - 1]?.rankGeneral ||
        row.rankGeneral === general[index + 1]?.rankGeneral,
    ),
  };
}

export async function validateRankLists(
  manager: EntityManager,
  collegeCourseId: string,
  runId: string,
) {
  const run = await findMatchingRun(manager, runId);
  if (run.collegeCourseId !== collegeCourseId || run.totalCandidates == null)
    throw new ConflictException('Rank list does not match this college course');
  await checkStoredRankings(
    manager,
    collegeCourseId,
    runId,
    run.totalCandidates,
  );
  return run;
}

export function approveRankLists(
  dataSource: DataSource,
  collegeCourseId: string,
  runId: string,
  approvedBy: string,
) {
  if (!approvedBy)
    throw new ConflictException('An administrator is required for approval');
  return dataSource.transaction('SERIALIZABLE', async (manager) => {
    await lockOffering(manager, collegeCourseId);
    const run = await validateRankLists(manager, collegeCourseId, runId);
    if (run.status !== Status.PENDING)
      throw new ConflictException(
        'Only the current pending pair can be approved',
      );
    const completedAt = new Date();
    for (const table of runTables) {
      await manager.update(
        table,
        { collegeCourseId, status: Status.COMPLETED },
        { status: Status.SUPERSEDED },
      );
      const result = await manager.update(
        table,
        { id: runId, collegeCourseId, status: Status.PENDING },
        { status: Status.COMPLETED, completedAt, approvedBy },
      );
      if (result.affected !== 1)
        throw new ConflictException('Rank lists changed during approval');
    }
    return {
      runId,
      status: Status.COMPLETED,
      totalCandidates: run.totalCandidates,
    };
  });
}

// Revalidate the exact pair the engine will read in its repeatable-read transaction.
export async function requireApprovedRankings(manager: EntityManager) {
  const offerings =
    (await manager.query(`SELECT DISTINCT options.college_course_id AS collegeCourseId
    FROM applicant_options options
    JOIN applications application ON application.id=options.application_id
    WHERE options.is_active=1 AND options.deleted_at IS NULL
      AND application.is_application_fee_paid=1 AND application.submitted_at IS NOT NULL
      AND application.status IN ('1','2','6','SUBMITTED','VERIFIED','CORRECTION_MODE')
    UNION SELECT college_course_id FROM general_rank_list_runs WHERE status='completed' AND total_candidates>0`)) as {
      collegeCourseId: string;
    }[];
  if (!offerings.length)
    throw new ConflictException('No approved rankings available');
  for (const { collegeCourseId } of offerings) {
    const runs = await manager.find(GeneralRankListRun, {
      where: { collegeCourseId, status: Status.COMPLETED },
    });
    if (runs.length !== 1 || !runs[0].approvedBy)
      throw new ConflictException(
        'Approve both rankings for ' + collegeCourseId,
      );
    await manager.findOneOrFail(CollegeCourse, {
      where: { id: collegeCourseId, isActive: true },
      select: { id: true },
    });
    await validateRankLists(manager, collegeCourseId, runs[0].id);
  }
}
