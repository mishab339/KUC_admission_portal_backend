import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeneralRankListRun } from '@/modules/rank-lists/entities/general-rank-list-run.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { GeneralRankListService } from '@/modules/rank-lists/services/general-rank-list.service';
import { CategoryRankListService } from '@/modules/rank-lists/services/category-rank-list.service';
import RankListQueueModule from '@/modules/rank-lists/queues/rank-list-queue.module';
import {
  CategoryRankListGenerationProcessor,
  GeneralRankListGenerationProcessor,
} from '@/modules/rank-lists/worker/rank-list-queue.processor';
import { GeneralRankList } from '@/modules/rank-lists/entities/general-rank-list.entity';
import { CategoryRankList } from '@/modules/rank-lists/entities/category-rank-list.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      GeneralRankListRun,
      GeneralRankList,
      CategoryRankList,
      CollegeCourse,
    ]),
    RankListQueueModule,
  ],
  providers: [
    GeneralRankListService,
    CategoryRankListService,
    GeneralRankListGenerationProcessor,
    CategoryRankListGenerationProcessor,
  ],
})
export class RankListWorkerModule {}
