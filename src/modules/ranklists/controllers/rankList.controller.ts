import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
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
import { RankListService } from '@/modules/ranklists/services/rankList.service';
import { RankListBatchService } from '@/modules/ranklists/services/rankList-batch.service';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { GenerateCategoryRankListDto } from '@/modules/ranklists/controllers/category-rank-list.controller';
import { GenerateRankListDto } from '@/modules/ranklists/dto/generat-category-rank-list.dto';

@ApiTags('Rank Lists - Admin')
@ApiBearerAuth()
@Roles(UserRole.ADMIN)
@Controller('admin/rank-lists')
export class RanListController {
  constructor(
    private readonly rankListService: RankListService,
    private readonly rankListBatchService: RankListBatchService,
  ) { }

  /**
   * Generate general rank list for a specific college course.
   * POST /admin/rank-lists/college-courses/:collegeCourseId/generate
   */
  @Post('college-courses/:collegeCourseId/generate')
  @ApiOperation({
    summary: 'Generate general rank list for a college course',
    description:
      'Generates the general rank list for a single college course based on applicant merit scores.',
  })
  @ApiParam({ name: 'collegeCourseId', description: 'UUID of the college course' })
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
  generateOne(
    @Param('collegeCourseId', new ParseUUIDPipe()) collegeCourseId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.rankListService.generateRankListForCollegeCourse(
      collegeCourseId,
      userId,
    );
  }

  /**
   * Generate general rank lists for multiple college courses in batch.
   * POST /admin/rank-lists/generate/general
   */
  @Post('/generate/general')
  @ApiOperation({
    summary: 'Generate general rank lists in batch',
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
  generateRound(
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateRankListDto,
  ) {
    return this.rankListBatchService.generateGeneralRankList(
      userId,
      dto,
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
  @ApiParam({ name: 'collegeCourseId', description: 'UUID of the college course' })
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
      await this.rankListService.getLatestCompletedRun(collegeCourseId);
    return this.rankListService.getGeneralEntries(run.id);
  }

  /**
   * Retrieve community rank list entries for a college course.
   * GET /admin/rank-lists/college-courses/:collegeCourseId/community
   */
  @Get('college-courses/:collegeCourseId/community')
  @ApiOperation({
    summary: 'Get community rank list entries for a college course',
    description:
      'Retrieves applicants ranked within their community category for a specific college course.',
  })
  @ApiParam({ name: 'collegeCourseId', description: 'UUID of the college course' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Community rank list entries retrieved',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'College course or rank list run not found',
  })
  async getCommunity(
    @Param('collegeCourseId', new ParseUUIDPipe()) collegeCourseId: string,
  ) {
    const run =
      await this.rankListService.getLatestCompletedRun(collegeCourseId);
    return this.rankListService.getCommunityEntries(run.id);
  }
}
