import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RanListController } from '@/modules/rank-lists/controllers/rank-list.controller';
import { GeneralRankListService } from '@/modules/rank-lists/services/general-rank-list.service';
import { CategoryRankListService } from '@/modules/rank-lists/services/category-rank-list.service';
import { GeneralRankListRun } from '@/modules/rank-lists/entities/general-rank-list-run.entity';
import { GeneralRankList } from '@/modules/rank-lists/entities/general-rank-list.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import RankListQueueModule from '@/modules/rank-lists/queues/rank-list-queue.module';
import { CategoryRankList } from '@/modules/rank-lists/entities/category-rank-list.entity';
import { CategoryRankListRun } from '@/modules/rank-lists/entities/category-rank-list-run.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      GeneralRankListRun,
      CategoryRankListRun,
      GeneralRankList,
      CategoryRankList,
      CollegeCourse,
    ]),
    RankListQueueModule,
  ],
  controllers: [RanListController],
  providers: [GeneralRankListService, CategoryRankListService],
  exports: [
    GeneralRankListService,
    CategoryRankListService,
    RankListQueueModule,
  ],
})
export class RankListModule {}
