import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CategoryRankListService } from '../services/category-rank-list.service';
import { CurrentUser } from '../../auth/decorator/current-user.decorator';
import { RankListBatchService } from '../services/rankList-batch.service';
import { UserRole } from '../../users/enums/user-role.enum';
import { Roles } from '../../auth/decorator/role.decorator';

export class GenerateCategoryRankListDto {
  triggeredBy?: string;
  reason?: string;
}

@Roles(UserRole.ADMIN)
@Controller('category/rank-list')
export class CategoryRankListController {
  constructor(
    private readonly categoryRankListService: CategoryRankListService,
    private readonly rankListBatchService: RankListBatchService,
  ) {}

  /**
   * Generates or regenerates the category rank list for a given college course.
   */

  @Post('/generate/category-rank-list')
  generateRound(
    @CurrentUser('id') userId: string,
    @Body('collegeCourseIds') collegeCourseIds: string[] | undefined,
  ) {
    return this.rankListBatchService.generateCategoryRankList(
      userId,
      collegeCourseIds,
    );
  }

  @Post('generate/:collegeCourseId')
  @HttpCode(HttpStatus.OK)
  async generate(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Body() dto: GenerateCategoryRankListDto,
  ) {
    return this.categoryRankListService.generate(
      collegeCourseId,
      dto.triggeredBy ?? null,
      dto.reason ?? 'initial',
    );
  }

  /**
   * Fetches the latest completed run metadata for a college course.
   */
  @Get('latest-run/:collegeCourseId')
  async getLatestCompletedRun(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
  ) {
    return this.categoryRankListService.getLatestCompletedRun(collegeCourseId);
  }

  /**
   * Fetches all entries for a given run ID, grouped by category ID.
   */
  @Get('runs/:collegeCourseId/entries')
  async getEntriesByCategory(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
  ) {
    const run =
      await this.categoryRankListService.getLatestCompletedRun(collegeCourseId);
    console.log(run);
    return this.categoryRankListService.getEntriesByCategory(run.id);
  }

  /**
   * Fetches entries for a single specific category within a run.
   */
  @Get('runs/:runId/categories/:categoryId')
  async getEntriesForCategory(
    @Param('runId', ParseUUIDPipe) runId: string,
    @Param('categoryId') categoryId: string,
  ) {
    return this.categoryRankListService.getEntriesForCategory(
      runId,
      categoryId,
    );
  }
}
