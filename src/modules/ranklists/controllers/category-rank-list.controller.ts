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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CategoryRankListService } from '@/modules/ranklists/services/category-rank-list.service';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { RankListBatchService } from '@/modules/ranklists/services/rankList-batch.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { Roles } from '@/modules/auth/decorator/role.decorator';

export class GenerateCategoryRankListDto {
  triggeredBy?: string;
  reason?: string;
}

@ApiTags('Rank Lists - Category')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('category/rank-list')
export class CategoryRankListController {
  constructor(
    private readonly categoryRankListService: CategoryRankListService,
    private readonly rankListBatchService: RankListBatchService,
  ) {}

  /**
   * Generate category rank lists for multiple college courses in batch.
   * POST /category/rank-list/generate/category-rank-list
   */
  @Post('/generate/category-rank-list')
  @ApiOperation({
    summary: 'Generate category rank lists in batch',
    description:
      'Generates category-wise rank lists (SC, ST, EWS, SEBC, etc.) for multiple college courses simultaneously. ' +
      'If collegeCourseIds is not provided, generates for all college courses.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Batch category rank list generation initiated',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid batch parameters',
  })
  generateRound(
    @CurrentUser('id') userId: string,
    @Body('collegeCourseIds') collegeCourseIds: string[] | undefined,
  ) {
    return this.rankListBatchService.generateCategoryRankList(
      userId,
      collegeCourseIds,
    );
  }

  /**
   * Generate category rank list for a specific college course.
   * POST /category/rank-list/generate/:collegeCourseId
   */
  @Post('generate/:collegeCourseId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate category rank list for a college course',
    description:
      'Generates category-wise rank list for a single college course. ' +
      'Separates applicants by their category (SC, ST, EWS, SEBC, etc.).',
  })
  @ApiParam({ name: 'collegeCourseId', description: 'UUID of the college course' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Category rank list generated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College course not found',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid or missing required data',
  })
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
   * Retrieve latest completed category rank list run metadata for a college course.
   * GET /category/rank-list/latest-run/:collegeCourseId
   */
  @Get('latest-run/:collegeCourseId')
  @ApiOperation({
    summary: 'Get latest category rank list run metadata',
    description:
      'Fetches the most recent completed category rank list generation run metadata for a college course.',
  })
  @ApiParam({ name: 'collegeCourseId', description: 'UUID of the college course' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Latest rank list run metadata retrieved',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College course or rank list run not found',
  })
  async getLatestCompletedRun(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
  ) {
    return this.categoryRankListService.getLatestCompletedRun(collegeCourseId);
  }

  /**
   * Retrieve all category rank list entries for a college course grouped by category.
   * GET /category/rank-list/runs/:collegeCourseId/entries
   */
  @Get('runs/:collegeCourseId/entries')
  @ApiOperation({
    summary: 'Get all category rank list entries grouped by category',
    description:
      'Fetches all applicants from the latest rank list run, organized by their category (SC, ST, EWS, etc.).',
  })
  @ApiParam({ name: 'collegeCourseId', description: 'UUID of the college course' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Category rank list entries retrieved',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College course or rank list run not found',
  })
  async getEntriesByCategory(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
  ) {
    const run =
      await this.categoryRankListService.getLatestCompletedRun(collegeCourseId);
    console.log(run);
    return this.categoryRankListService.getEntriesByCategory(run.id);
  }

  /**
   * Retrieve category rank list entries for a single specific category within a run.
   * GET /category/rank-list/runs/:runId/categories/:categoryId
   */
  @Get('runs/:runId/categories/:categoryId')
  @ApiOperation({
    summary: 'Get rank list entries for a specific category',
    description:
      'Retrieves applicants in a specific category (e.g., SC, ST, EWS) from a particular rank list run.',
  })
  @ApiParam({ name: 'runId', description: 'UUID of the rank list run' })
  @ApiParam({ name: 'categoryId', description: 'Category identifier (e.g., SC, ST, EWS, SEBC)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Category entries retrieved',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Rank list run or category not found',
  })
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
