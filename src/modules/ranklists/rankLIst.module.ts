import { Module } from '@nestjs/common';
import { RanListController } from './controllers/rankList.controller';
import {
  RANK_LIST_GENERATION_QUEUE,
  RankListBatchService,
  RankLIstGenerationProcessor,
} from './services/rankList-batch.service';
import { RankListService } from './services/rankList.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RankListRun } from './entities/rank-list-run.entity';
import { RankListEntry } from './entities/general-rankList.entity';
import { CommunityRankListEntry } from './entities/community-rankList.entity';
import { BullModule } from '@nestjs/bullmq';
import { CollegeCourse } from '../colleges/entities/college-course.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RankListRun,
      RankListEntry,
      CommunityRankListEntry,
      CollegeCourse
    ]),
    BullModule.registerQueue({
      name: RANK_LIST_GENERATION_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      },
    }),
  ],
  controllers: [RanListController],
  providers: [
    RankLIstGenerationProcessor,
    RankListBatchService,
    RankListService,
  ],
  exports: [RankListService],
})
export class RankListModule {}
