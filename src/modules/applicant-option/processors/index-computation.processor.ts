import { Processor, WorkerHost } from '@nestjs/bullmq';
import { INDEX_COMPUTATION_QUEUE } from '@/modules/indexMarks/constants/index-mark.constant';
import { Logger } from '@nestjs/common';
import { ApplicantIndexService } from '@/modules/applicant-option/services/applicant-index.service';
import { Job } from 'bullmq';
import { IndexComputationJobData } from '@/modules/indexMarks/interfaces/index-mark.interface';

@Processor(INDEX_COMPUTATION_QUEUE, { concurrency: 10 })
export class IndexComputationProcessor extends WorkerHost {
  private readonly logger = new Logger(IndexComputationProcessor.name);

  constructor(private readonly applicantIndexService: ApplicantIndexService) {
    super();
    this.logger.log('IndexComputationProcessor initialized');
  }

  async process(
    job: Job<IndexComputationJobData>,
    token?: string,
  ): Promise<void> {
    this.logger.log(`Processing job ${job.id}: ${job.name}`);

    const { applicantOptionId, applicationId, collegeCourseId } = job.data;

    this.logger.debug(
      `Computing index: application=${applicationId} collegeCourse=${collegeCourseId} (attempt ${job.attemptsMade + 1})`,
    );
    await this.applicantIndexService.computeAndStore(
      applicantOptionId,
      applicationId,
      collegeCourseId,
      job.data.computationRequestId,
    );

    this.logger.log(`Index computation completed for job ${job.id}`);
  }
}
