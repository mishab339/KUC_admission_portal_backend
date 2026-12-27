import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import { RankListGenerationJobData } from '@/modules/rank-lists/interfaces/rank-list.interface';
import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

function failureMessage(reason?: string) {
  if (reason?.startsWith('Resolve pending corrections')) return 'Resolve pending corrections before retrying.';
  if (reason?.startsWith('Compute all applicant indices')) return 'Complete missing index marks before retrying.';
  if (reason?.startsWith('Incomplete ranking data')) return 'Check incomplete ranking data before retrying.';
  if (reason?.startsWith('UG admissions are closed')) return 'UG admissions are closed.';
  if (reason?.startsWith('Active college course not found')) return 'Check the active college course mapping.';
  if (reason?.includes('stalled more than')) return 'Worker stalled. Check the rank worker before retrying.';
  return 'Generation failed. Check the run history and worker logs before retrying.';
}

@Injectable()
export class RankListQueueProducer {
  constructor(
    @InjectQueue(QUEUE_NAMES.GENERAL_RANK_LIST_GENERATION_QUEUE)
    private readonly generalRankListQueue: Queue<RankListGenerationJobData>,
  ) {}

  async getGenerationProgress(collegeCourseId: string) {
    const job = await this.generalRankListQueue.getJob('paired-' + collegeCourseId);
    if (!job) return null;
    const state = await job.getState();
    if (state === 'unknown') return null;
    return {
      state,
      busy: state !== 'completed' && state !== 'failed',
      progress: state === 'completed' ? 100 : state === 'active' ? Number(job.progress) || 0 : 0,
      attempts: job.attemptsMade,
      maxAttempts: job.opts.attempts ?? 1,
      finishedAt: job.finishedOn,
      runId: state === 'completed' ? job.returnvalue?.runId : undefined,
      errorMessage: state === 'failed' ? failureMessage(job.failedReason) : undefined,
    };
  }

  async overview(page: number) {
    const queue = this.generalRankListQueue;
    const offset = (page - 1) * 10;
    const [counts, failed, workers, paused] = await Promise.all([
      queue.getJobCounts('waiting', 'active', 'delayed', 'completed', 'failed'),
      queue.getFailed(offset, offset + 9),
      queue.getWorkersCount().catch(() => null),
      queue.isPaused(),
    ]);
    return {
      waiting: counts.waiting,
      active: counts.active,
      retrying: counts.delayed,
      completed: counts.completed,
      failed: counts.failed,
      workers,
      paused,
      failures: failed.filter(Boolean).map(job => ({
        collegeCourseId: job.data.collegeCourseId as string,
        attempts: job.attemptsMade,
        errorMessage: failureMessage(job.failedReason),
      })),
    };
  }

  async addToGeneralRankListQueue(
    targetIds: string[],
    triggeredBy: string | null,
    failedOnly = false,
  ): Promise<number> {
    const uniqueIds = [...new Set(targetIds)];
    const queue = this.generalRankListQueue;
    if (await queue.isPaused()) throw new ConflictException('Rank generation queue is paused');
    let queued = 0;
    // Keep one job per offering. Requeue only terminal jobs, never remove a live job.
    for (let index = 0; index < uniqueIds.length; index += 25) {
      const batch = uniqueIds.slice(index, index + 25);
      const scheduled = await Promise.all(batch.map(async collegeCourseId => {
        const jobId = 'paired-' + collegeCourseId;
        const data = { collegeCourseId, triggeredBy };
        const existing = await queue.getJob(jobId);
        if (existing) {
          const state = await existing.getState();
          if (state !== 'failed' && (failedOnly || state !== 'completed')) return false;
          await existing.updateData(data);
          await existing.updateProgress(0);
          await existing.retry(state, { resetAttemptsMade: true, resetAttemptsStarted: true });
          return true;
        }
        if (failedOnly) return false;
        await queue.add('generate-rank-list', data, {
          jobId,
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: false,
          removeOnFail: false,
        });
        return true;
      }));
      queued += scheduled.filter(Boolean).length;
    }
    if (failedOnly && !queued) throw new ConflictException('This job is no longer failed. Refresh the queue.');
    return queued;
  }

  async addToCategoryRankListQueue(triggeredBy: string | null, targetIds: string[]) {
    return this.addToGeneralRankListQueue(targetIds, triggeredBy);
  }
}
