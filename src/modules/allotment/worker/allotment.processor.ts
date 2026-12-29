import { AuditLogService } from '@/modules/audit-logs/audit-log.service';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { HttpException, Logger } from '@nestjs/common';
import { Job, UnrecoverableError } from 'bullmq';
import { QUEUE_NAMES } from '@/infrastructure/queue/queue.constants';
import { AllotmentClaudeService } from '../services/allotemnt.claude.service';
import { AllotmentRoundService } from '../services/allotment-round.service';
import type { RoundExecution } from '../queues/allotment.producer';

@Processor(QUEUE_NAMES.ALLOTMENT_QUEUE, {
  concurrency: 1,
  lockDuration: 600000,
  maxStalledCount: 0,
})
export class AllotmentProcessor extends WorkerHost {
  private readonly logger = new Logger(AllotmentProcessor.name);

  constructor(
    private readonly audit: AuditLogService,
    private readonly rounds: AllotmentRoundService,
    private readonly execution: AllotmentClaudeService,
  ) {
    super();
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job<RoundExecution>) {
    return this.audit.workerAttempt('Allotment', 'Execute round', job.data.userId, job.data.roundId, 'success');
  }

  @OnWorkerEvent('failed')
  onFailed(job?: Job<RoundExecution>) {
    if (job) return this.audit.workerAttempt('Allotment', 'Execute round', job.data.userId, job.data.roundId, 'failed');
  }

  async process(job: Job<RoundExecution>) {
    if (job.name !== 'execute-round') throw new UnrecoverableError('Unsupported allotment job');
    const { roundId, academicYear, userId, updatedAt } = job.data;
    const round = await this.rounds.findOne(roundId);
    if (round.updatedAt.toISOString() !== updatedAt)
      throw new UnrecoverableError('Review: Round settings changed. Check the round and confirm execution again.');
    try {
      return await this.execution.executeAllotment(roundId, academicYear, userId);
    } catch (error) {
      this.logger.error('Allotment failed for round ' + roundId, error instanceof Error ? error.stack : undefined);
      if (error instanceof HttpException && error.getStatus() < 500 &&
          /^(UG admissions are closed|Resolve pending corrections|No approved rankings|Approve both rankings|Rank list|Round |Publish |Complete |No published|Previous round|Close supplementary|An allotment run)/i.test(error.message))
        throw new UnrecoverableError('Review: ' + error.message.slice(0, 240));
      throw new UnrecoverableError('Review: Check the reporting dates, previous round, approved rankings, vacancies and worker logs.');
    }
  }
}
