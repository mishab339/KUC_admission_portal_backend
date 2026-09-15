import { Module } from '@nestjs/common';
import { RanListController } from './controllers/rankList.controller';
import {
  CATEGORY_RANK_LIST_GENERATION_QUEUE,
  CategoryRankListGenerationProcessor,
  GENERAL_RANK_LIST_GENERATION_QUEUE,
  RankListBatchService,
  RankListGenerationProcessor,
} from './services/rankList-batch.service';
import { RankListService } from './services/rankList.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RankListRun } from './entities/general-rank-list-run.entity';
import { RankListEntry } from './entities/general-rankList.entity';
import { CommunityRankListEntry } from './entities/community-rankList.entity';
import { BullModule } from '@nestjs/bullmq';
import { CollegeCourse } from '../colleges/entities/college-course.entity';
import { CategoryRankListController } from './controllers/category-rank-list.controller';
import { CategoryRankListService } from './services/category-rank-list.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RankListRun,
      RankListEntry,
      CommunityRankListEntry,
      CollegeCourse,
    ]),
    BullModule.registerQueue({
      name: GENERAL_RANK_LIST_GENERATION_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      },
    }),
    BullModule.registerQueue({
      name: CATEGORY_RANK_LIST_GENERATION_QUEUE,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 2000,
      },
    }),
  ],
  controllers: [RanListController,CategoryRankListController],
  providers: [
    RankListGenerationProcessor,
    CategoryRankListGenerationProcessor,
    RankListBatchService,
    RankListService,
    CategoryRankListService
  ],
  exports: [RankListService],
})
export class RankListModule {}
