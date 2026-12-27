import { RankListGenerationService } from '../services/rank-list-generation.service';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  ParseIntPipe,
  Query,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { CategoryRankListService } from '@/modules/rank-lists/services/category-rank-list.service';
import {
  GenerateCategoryRankListDto,
  GenerateRankListDto,
} from '@/modules/rank-lists/dto/generate-rank-list.dto';
import { GeneralRankListService } from '@/modules/rank-lists/services/general-rank-list.service';

@ApiTags('Rank Lists - Admin')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/rank-lists')
export class RankListController {
  constructor(
    private readonly generation: RankListGenerationService,
    private readonly generalRankListService: GeneralRankListService,
    private readonly categoryRankListService: CategoryRankListService,
  ) {}

  @Get('generation/queue')
  @ApiOperation({ summary: 'Monitor the latest queued generation per offering and list failed jobs' })
  queueOverview(@Query('page', new ParseIntPipe({ optional: true })) page = 1) {
    return this.generation.queueOverview(page);
  }

  @Post('college-courses/:collegeCourseId/retry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retry a failed paired generation job' })
  retry(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.generation.queueForCollegeCourses(userId, [collegeCourseId], true);
  }

  @Get('college-courses/:collegeCourseId/status')
  status(@Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string) {
    return this.generation.getGenerationStatus(collegeCourseId);
  }

  @Get('runs/:runId/review')
  review(@Param('runId', ParseUUIDPipe) runId: string) {
    return this.generation.review(runId);
  }

  @Post('college-courses/:collegeCourseId/runs/:runId/approve')
  @HttpCode(HttpStatus.OK)
  approve(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Param('runId', ParseUUIDPipe) runId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.generation.approve(collegeCourseId, runId, userId);
  }

  @Post('/generate/college-courses/:collegeCourseId/general')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate paired general and category rank lists for review',
    description:
      'Generates the general rank list for a single college course based on applicant merit scores.',
  })
  @ApiParam({
    name: 'collegeCourseId',
    description: 'UUID of the college course',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'General rank list generated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College course not found',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid or missing required data',
  })
  async generateGeneralRankListForCourse(
    @Param('collegeCourseId', new ParseUUIDPipe()) collegeCourseId: string,
    @CurrentUser('id') userId: string,
  ) {
    await this.generation.requireIdleQueue(collegeCourseId);
    return this.generation.generateForCollegeCourse(collegeCourseId, userId);
  }

  /**
   * Generate category rank list for a specific college course.
   * POST /category/rank-list/generate/:collegeCourseId
   */
  @Post('generate/collegeCourse/:collegeCourseId/category')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Generate paired general and category rank lists for review',
    description:
      'Generates category-wise rank list for a single college course. ' +
      'Separates applicants by their category (SC, ST, EWS, SEBC, etc.).',
  })
  @ApiParam({
    name: 'collegeCourseId',
    description: 'UUID of the college course',
  })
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
  async generateCategoryRankListForCourse(
    @Param('collegeCourseId', ParseUUIDPipe) collegeCourseId: string,
    @Body() dto: GenerateCategoryRankListDto,
    @CurrentUser('id') userId: string,
  ) {
    await this.generation.requireIdleQueue(collegeCourseId);
    return this.generation.generateForCollegeCourse(
      collegeCourseId,
      userId,
      dto.reason ?? 'initial',
    );
  }

  /**
   * Generate general rank lists for multiple college courses in batch.
   * POST /admin/rank-lists/generate/general
   */
  @Post('/generate/general')
  @ApiOperation({
    summary: 'Generate paired general and category rank lists for review',
    description:
      'Generates general rank lists for multiple college courses simultaneously.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Batch rank list generation initiated',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid batch parameters',
  })
  generateGeneralRankList(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateRankListDto,
  ) {
    return this.generation.queueForCollegeCourses(
      userId,
      dto?.collegeCourseIds,
    );
  }

  /**
   * Generate category rank lists for multiple college courses in batch.
   * POST /category/rank-list/generate/category-rank-list
   */
  @Post('/generate/category')
  @ApiOperation({
    summary: 'Generate paired general and category rank lists for review',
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
  generateCategoryRankList(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateRankListDto,
  ) {
    return this.generation.queueForCollegeCourses(
      userId,
      dto?.collegeCourseIds,
    );
  }

  /**
   * Retrieve general rank list entries for a college course.
   * GET /admin/rank-lists/college-courses/:collegeCourseId/general
   */
  @Get('college-courses/:collegeCourseId/general')
  @ApiOperation({
    summary: 'Get general rank list entries for a college course',
    description:
      'Retrieves all applicants ranked by merit for a specific college course.',
  })
  @ApiParam({
    name: 'collegeCourseId',
    description: 'UUID of the college course',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'General rank list entries retrieved',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College course or rank list run not found',
  })
  async getGeneral(
    @Param('collegeCourseId', new ParseUUIDPipe()) collegeCourseId: string,
  ) {
    const run =
      await this.generalRankListService.getLatestCompletedRun(collegeCourseId);
    return this.generalRankListService.getGeneralRankListForRun(run.id);
  }

  /**
   * Retrieve all category rank list entries for a college course grouped by category.
   * GET /category/rank-list/runs/:collegeCourseId/entries
   */
  @Get('college-courses/:collegeCourseId/category')
  @ApiOperation({
    summary: 'Get all category rank list entries grouped by category',
    description:
      'Fetches all applicants from the latest rank list run, organized by their category (SC, ST, EWS, etc.).',
  })
  @ApiParam({
    name: 'collegeCourseId',
    description: 'UUID of the college course',
  })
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
    return this.categoryRankListService.getCategoryRankList(run.id);
  }

  /**
   * Retrieve category rank list entries for a single specific category within a run.
   * GET /category/rank-list/runs/:runId/categories/:categoryId
   */
  @Get('rank-list-run/:runId/categories/:categoryId')
  @ApiOperation({
    summary: 'Get rank list entries for a specific category',
    description:
      'Retrieves applicants in a specific category (e.g., SC, ST, EWS) from a particular rank list run.',
  })
  @ApiParam({ name: 'runId', description: 'UUID of the rank list run' })
  @ApiParam({
    name: 'categoryId',
    description: 'Category identifier (e.g., SC, ST, EWS, SEBC)',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Category entries retrieved',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Rank list run or category not found',
  })
  async getCategoryRankListByRunId(
    @Param('runId', ParseUUIDPipe) runId: string,
    @Param('categoryId') categoryId: string,
  ) {
    return this.categoryRankListService.getCategoryRankListByRunId(
      runId,
      categoryId,
    );
  }

  /**
   * Retrieve latest completed category rank list run metadata for a college course.
   * GET /category/rank-list/latest-run/:collegeCourseId
   */
  @Get('rank-list-run/:collegeCourseId/category')
  @ApiOperation({
    summary: 'Get latest category rank list run metadata',
    description:
      'Fetches the most recent completed category rank list generation run metadata for a college course.',
  })
  @ApiParam({
    name: 'collegeCourseId',
    description: 'UUID of the college course',
  })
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
}
