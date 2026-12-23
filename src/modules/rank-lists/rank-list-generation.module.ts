import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { GeneralRankListRun } from './entities/general-rank-list-run.entity';
import { CategoryRankListRun } from './entities/category-rank-list-run.entity';
import { GeneralRankList } from './entities/general-rank-list.entity';
import { CategoryRankList } from './entities/category-rank-list.entity';
import RankListQueueModule from './queues/rank-list-queue.module';
import { RankListGenerationService } from './services/rank-list-generation.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CollegeCourse,
      GeneralRankListRun,
      CategoryRankListRun,
      GeneralRankList,
      CategoryRankList,
    ]),
    RankListQueueModule,
  ],
  providers: [RankListGenerationService],
  exports: [RankListGenerationService, TypeOrmModule, RankListQueueModule],
})
export class RankListGenerationModule {}
