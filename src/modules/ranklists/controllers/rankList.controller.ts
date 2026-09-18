import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { RankListService } from '../services/rankList.service';
import { RankListBatchService } from '../services/rankList-batch.service';
import { CurrentUser } from '../../auth/decorator/current-user.decorator';
import { Roles } from '../../auth/decorator/role.decorator';
import { UserRole } from '../../users/enums/user-role.enum';
import { GenerateCategoryRankListDto } from './category-rank-list.controller';
import { GenerateRankListDto } from '../dto/generat-category-rank-list.dto';

@Roles(UserRole.ADMIN)
@Controller('admin/rank-lists')
export class RanListController {
  constructor(
    private readonly rankListService: RankListService,
    private readonly rankListBatchService: RankListBatchService,
  ) { }

  /** Generate (or regenerate) the ranklist for a single college_course synchronously */
  @Post('college-courses/:collegeCourseId/generate')
  generateOne(
    @Param('collegeCourseId', new ParseUUIDPipe()) collegeCourseId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.rankListService.generateRankListForCollegeCourse(
      collegeCourseId,
      userId,
    );
  }

  /** Queue rank list generation across every (or a specified subset of) college_courses*/
  @Post('/generate/general')
  generateRound(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateRankListDto,
  ) {
    return this.rankListBatchService.generateGeneralRankList(
      userId,
      dto,
    );
  }

  @Get('college-courses/:collegeCourseId/general')
  async getGeneral(
    @Param('collegeCourseId', new ParseUUIDPipe()) collegeCourseId: string,
  ) {
    const run =
      await this.rankListService.getLatestCompletedRun(collegeCourseId);
    return this.rankListService.getGeneralEntries(run.id);
  }

  @Get('college-courses/:collegeCourseId/community')
  async getCommunity(
    @Param('collegeCourseId', new ParseUUIDPipe()) collegeCourseId: string,
  ) {
    const run =
      await this.rankListService.getLatestCompletedRun(collegeCourseId);
    return this.rankListService.getCommunityEntries(run.id);
  }
}
