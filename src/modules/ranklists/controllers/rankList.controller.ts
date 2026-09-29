import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { RankListService } from '@/modules/ranklists/services/rankList.service';
import { RankListBatchService } from '@/modules/ranklists/services/rankList-batch.service';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { GenerateCategoryRankListDto } from '@/modules/ranklists/controllers/category-rank-list.controller';
import { GenerateRankListDto } from '@/modules/ranklists/dto/generat-category-rank-list.dto';

@Roles(UserRole.ADMIN)
@Controller('admin/rank-lists')
export class RanListController {
  constructor(
    private readonly rankListService: RankListService,
    private readonly rankListBatchService: RankListBatchService,
  ) { }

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
