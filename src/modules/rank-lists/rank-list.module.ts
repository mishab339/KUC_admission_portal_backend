import { Module } from '@nestjs/common';
import { RankListController } from './controllers/rank-list.controller';
import { RankListGenerationModule } from './rank-list-generation.module';
import { GeneralRankListService } from './services/general-rank-list.service';
import { CategoryRankListService } from './services/category-rank-list.service';

@Module({
  imports: [RankListGenerationModule],
  controllers: [RankListController],
  providers: [GeneralRankListService, CategoryRankListService],
  exports: [
    GeneralRankListService,
    CategoryRankListService,
    RankListGenerationModule,
  ],
})
export class RankListModule {}
