import { CollegeRankController } from './controllers/college-rank.controller';
import { CollegeRankService } from './services/college-rank.service';
import { SectionRankController } from './controllers/section-rank.controller';
import { SectionRankService } from './services/section-rank.service';
import { Module } from '@nestjs/common';
import { RankListController } from './controllers/rank-list.controller';
import { RankListGenerationModule } from './rank-list-generation.module';
import { GeneralRankListService } from './services/general-rank-list.service';
import { CategoryRankListService } from './services/category-rank-list.service';

@Module({
  imports: [RankListGenerationModule],
  controllers: [RankListController, SectionRankController, CollegeRankController],
  providers: [
    SectionRankService,
    CollegeRankService,
    GeneralRankListService,
    CategoryRankListService,
  ],
  exports: [
    GeneralRankListService,
    CategoryRankListService,
    RankListGenerationModule,
  ],
})
export class RankListModule {}
