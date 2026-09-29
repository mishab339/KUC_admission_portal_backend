import { Module } from '@nestjs/common';
import { RanListController } from '@/modules/ranklists/controllers/rankList.controller';
import {
  CATEGORY_RANK_LIST_GENERATION_QUEUE,
  CategoryRankListGenerationProcessor,
  GENERAL_RANK_LIST_GENERATION_QUEUE,
  RankListBatchService,
  RankListGenerationProcessor,
} from '@/modules/ranklists/services/rankList-batch.service';
import { RankListService } from '@/modules/ranklists/services/rankList.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RankListRun } from '@/modules/ranklists/entities/general-rank-list-run.entity';
import { RankListEntry } from '@/modules/ranklists/entities/general-rankList.entity';
import { CommunityRankListEntry } from '@/modules/ranklists/entities/community-rankList.entity';
import { BullModule } from '@nestjs/bullmq';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { CategoryRankListController } from '@/modules/ranklists/controllers/category-rank-list.controller';
import { CategoryRankListService } from '@/modules/ranklists/services/category-rank-list.service';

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
