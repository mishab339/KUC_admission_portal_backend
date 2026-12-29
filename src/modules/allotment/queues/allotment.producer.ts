import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import { InjectQueue } from '@nestjs/bullmq';
import { ConflictException, Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';

export interface RoundExecution {
  roundId: string;
  academicYear: string;
  userId: string;
  updatedAt: string;
}

@Injectable()
export class AllotmentQueueProducer {
  constructor(
    @InjectQueue(QUEUE_NAMES.ALLOTMENT_QUEUE)
    private readonly queue: Queue<RoundExecution>,
  ) {}

  async status(roundId: string) {
    const job = await this.queue.getJob('round-' + roundId);
    if (!job) return null;
    const state = await job.getState();
    if (state === 'unknown' || state === 'completed') return null;
    return {
      state,
      busy: state !== 'failed',
      academicYear: job.data.academicYear,
      requestedAt: job.timestamp,
      startedAt: job.processedOn,
      failedAt: state === 'failed' ? job.finishedOn : undefined,
      message: state === 'failed'
        ? (job.failedReason?.startsWith('Review: ') ? job.failedReason.slice(8) :
            'Execution stopped. Check the worker logs and round status before retrying.')
        : undefined,
    };
  }

  async availability() {
    const [paused, workers] = await Promise.all([
      this.queue.isPaused(),
      this.queue.getWorkersCount().catch(() => null),
    ]);
    return { paused, workers };
  }

  async enqueue(data: RoundExecution) {
    const { paused, workers } = await this.availability();
    if (paused || workers === 0)
      throw new ConflictException('Start or resume the allotment worker before running this round');
    const jobId = 'round-' + data.roundId;
    const previous = await this.queue.getJob(jobId);
    if (previous) {
      const state = await previous.getState();
      if (state !== 'failed' && state !== 'completed')
        throw new ConflictException('This round is already queued or running');
      await previous.remove();
    }
    await this.queue.add('execute-round', data, {
      jobId, attempts: 1, removeOnComplete: true, removeOnFail: false,
    });
    return { roundId: data.roundId, state: 'queued' };
  }
}
