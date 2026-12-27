import { AllotmentRoundService } from '../services/allotment-round.service';
import {
  ParseUUIDPipe,
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  BadRequestException,
  Query,
} from '@nestjs/common';
import { AllotmentService } from '../services/allotment.gemini.service';
import { CreateAllotmentDto } from '../dto/create-allotment.dto';
import { UpdateAllotmentDto } from '../dto/update-allotment.dto';
import { AllotmentEngineService } from '@/modules/allotment/services/allotment-engine.gemini.service';
import { ExecuteAllotmentDto } from '../dto/execute-allotment.dto';
import { ApiOperation, ApiParam, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { AllotmentAnalysis } from '../interfaces/allotment-analysis.interfaces';
import {
  AllotmentQueryResult,
  AllotmentResetResult,
  AllotmentStatsResult,
  ComparisonResult,
  PreparationStatus,
} from '../interfaces/allotment.interface';
import { GetAllotmentsQueryDto } from '../dto/get-allotment-query.dto';
import {
  Allotment,
  AllotmentStatus,
} from '../entities/allotment.gemini.entity';
import { PrepareAllotmentDataDto } from '../dto/prepare-allotment.dto';
import { AllotmentClaudeService } from '../services/allotemnt.claude.service';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';

import {Roles} from '@/modules/auth/decorator/role.decorator';
import {UserRole} from '@/modules/users/enums/user-role.enum';
@Roles(UserRole.ADMIN)
@Controller('admin/allotment')
export class AllotmentController {
  constructor(
    private readonly rounds: AllotmentRoundService,
    private readonly allotmentService: AllotmentService,
    private readonly allotmentEngine: AllotmentEngineService,
    private readonly allotmentClaudeService: AllotmentClaudeService,
  ) {}

  @Get('rounds/monitor')
  @ApiOperation({ summary: 'Monitor allotment jobs and reporting schedules' })
  monitor() {
    return this.rounds.monitor();
  }

  @Post('rounds/:roundId/queue')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Queue an allotment round for execution and publication' })
  queueExecution(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Body() dto: ExecuteAllotmentDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.rounds.queueExecution(roundId, dto.academicYear, userId);
  }

  @Post()
  create(@Body() createAllotmentDto: CreateAllotmentDto) {
    return this.allotmentService.create(createAllotmentDto);
  }

  @Get()
  findAll() {
    return this.allotmentService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.allotmentService.findOne(+id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateAllotmentDto: UpdateAllotmentDto,
  ) {
    return this.allotmentService.update(+id, updateAllotmentDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.allotmentService.remove(+id);
  }

  /**
   * Admin executes allotment batch run for a given round (Trial, 1st, 2nd, etc.)
   */
  @Roles(UserRole.ADMIN)
  @Post('rounds/:roundId/execute')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Execute allotment for a round',
    description:
      'Runs complete two-phase allotment workflow. Phase 1: General Merit from GeneralRankList. Phase 2: Category/Reservation allocation from CategoryRankList.',
  })
  @ApiResponse({
    status: 200,
    description: 'Allotment executed successfully',
    schema: {
      example: {
        roundId: '550e8400-e29b-41d4-a716-446655440000',
        roundNumber: 1,
        totalAllotted: 1250,
        generalPhase: 850,
        categoryPhase: 400,
        status: 'ALLOTMENT_PUBLISHED',
        executedAt: '2024-12-10T15:30:00.000Z',
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Invalid request or round not in correct state (e.g., already published)',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Round not found' })
  async executeRound(
    @Param('roundId') roundId: string,
    @Body() dto: ExecuteAllotmentDto,
    @CurrentUser('id') userId: string,
  ) {
    if (!dto.academicYear) {
      throw new BadRequestException('roundId and academicYear are required');
    }
    await this.rounds.requireIdle(roundId);
    return this.allotmentClaudeService.executeAllotment(
      roundId,
      dto.academicYear,
      userId,
    );
  }

  /**
   * Get detailed allotment analysis for a round
   *
   * Returns:
   * - Total allocations with status breakdown
   * - Phase-wise split (General Merit vs Category)
   * - Trial vs production counts
   * - Unallocated candidates
   * - Trial comparison if available
   *
   * @param roundId - Allotment round ID
   * @returns Comprehensive analysis
   */
  @Get('analysis/:roundId')
  @ApiOperation({
    summary: 'Get allotment analysis for a round',
    description:
      'Provides detailed breakdown of allotment results including phase-wise split, trial vs production comparison, and unallocated count.',
  })
  @ApiParam({
    name: 'roundId',
    description: 'Allotment round ID (UUID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Analysis retrieved successfully',
    schema: {
      example: {
        roundId: '550e8400-e29b-41d4-a716-446655440000',
        roundNumber: 1,
        roundType: 'FIRST_ALLOTMENT',
        status: 'ALLOTMENT_PUBLISHED',
        totalAllotted: 1250,
        generalPhaseAllotted: 850,
        categoryPhaseAllotted: 400,
        trialRecords: 1300,
        productionRecords: 1250,
        unallocatedCandidates: 150,
        comparisonWithTrial: {
          trialTotal: 1300,
          productionTotal: 1250,
          difference: -50,
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Round not found' })
  async getAllotmentAnalysis(
    @Param('roundId') roundId: string,
  ): Promise<AllotmentAnalysis> {
    // return this.allotmentService.getAllotmentAnalysis(roundId);
    return this.allotmentClaudeService.getAllotmentAnalysis(roundId);
  }

  /**
   * Query allotment results with filtering and pagination
   *
   * Supports filtering by:
   * - Trial/Production status
   * - Allotment status (ALLOTTED, TEMPORARY_ADMITTED, etc.)
   * - College course
   *
   * @param roundId - Allotment round ID
   * @param query - Filters and pagination
   * @returns Paginated allotment records
   */
  @Get('round/:roundId/filters')
  @ApiOperation({ summary: 'Programmes and quotas with results in this round' })
  resultFilters(@Param('roundId') roundId: string) {
    return this.allotmentClaudeService.resultFilters(roundId);
  }

  @Get('round/:roundId')
  @ApiOperation({
    summary: 'Get allotments for a round with filtering',
    description:
      'Query allotment results with optional filters (trial/production, status, course) and pagination support.',
  })
  @ApiParam({
    name: 'roundId',
    description: 'Allotment round ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiQuery({
    name: 'isTrial',
    required: false,
    type: Boolean,
    description: 'Filter by trial/production status',
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: AllotmentStatus,
    description: 'Filter by allotment status',
  })
  @ApiQuery({
    name: 'collegeCourseId',
    required: false,
    description: 'Filter by college course',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Results per page (default: 50, max: 1000)',
  })
  @ApiQuery({
    name: 'offset',
    required: false,
    type: Number,
    description: 'Page offset (default: 0)',
  })
  @ApiResponse({
    status: 200,
    description: 'Allotments retrieved successfully',
    schema: {
      example: {
        total: 1250,
        limit: 50,
        offset: 0,
        data: [
          {
            id: 'alloc-uuid-1',
            roundId: 'round-uuid',
            applicationId: 'app-uuid-1',
            collegeCourseId: 'course-uuid-1',
            allottedQuota: 'OPEN_MERIT',
            status: 'ALLOTTED',
            isTrial: false,
            createdAt: '2024-12-10T10:00:00Z',
          },
        ],
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Round not found' })
  async getAllotments(
    @Param('roundId') roundId: string,
    @Query() query: GetAllotmentsQueryDto,
  ): Promise<AllotmentQueryResult> {
    // return this.allotmentService.getAllotments(roundId, {
    //   isTrial: query.isTrial,
    //   status: query.status,
    //   collegeCourseId: query.collegeCourseId,
    //   limit: query.limit,
    //   offset: query.offset,
    // });

    return this.allotmentClaudeService.getAllotments(roundId, {
      isTrial: query.isTrial,
      status: query.status,
      collegeCourseId: query.collegeCourseId,
      courseId: query.courseId,
      quota: query.quota,
      limit: query.limit,
      offset: query.offset,
    });
  }

  /**
   * Get allotment for a specific candidate
   *
   * @param roundId - Allotment round ID
   * @param applicationId - Student application ID
   * @returns Allotment record with all relations
   */
  @Get('round/:roundId/candidate/:applicationId')
  @ApiOperation({
    summary: 'Get allotment for specific candidate',
    description: 'Retrieve allotment result for a student in a given round.',
  })
  @ApiParam({
    name: 'roundId',
    description: 'Allotment round ID',
  })
  @ApiParam({
    name: 'applicationId',
    description: 'Student application ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Allotment retrieved successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'No allotment found' })
  async getCandidateAllotment(
    @Param('roundId') roundId: string,
    @Param('applicationId') applicationId: string,
  ): Promise<Allotment> {
    return this.allotmentService.getCandidateAllotment(roundId, applicationId);
  }

  /**
   * Compare trial vs production allotment
   *
   * Shows:
   * - Trial total allocations
   * - Production total allocations
   * - Improvements (allocated in production but not trial)
   * - Regressions (allocated in trial but not production)
   *
   * @param roundNumber - Round number (e.g., 1 for Round 1)
   * @returns Comparison analysis
   */
  @Get('compare/round/:roundNumber')
  @ApiOperation({
    summary: 'Compare trial vs production allotment',
    description:
      'Analyze differences between trial and production allotment for a round number. Shows improvements and regressions.',
  })
  @ApiParam({
    name: 'roundNumber',
    description: 'Round number (1, 2, 3, etc.)',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description: 'Comparison retrieved successfully',
    schema: {
      example: {
        trialRound: {
          id: 'trial-round-uuid',
          roundNumber: 1,
          roundType: 'TRIAL',
        },
        productionRound: {
          id: 'prod-round-uuid',
          roundNumber: 1,
          roundType: 'FIRST_ALLOTMENT',
        },
        trialTotal: 1300,
        productionTotal: 1250,
        improvements: 50,
        regressions: 100,
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 404,
    description: 'Trial or production round not found',
  })
  async compareTrialAndProduction(
    @Param('roundNumber') roundNumber: string,
  ): Promise<ComparisonResult> {
    const roundNum = parseInt(roundNumber, 10);
    if (isNaN(roundNum) || roundNum < 1) {
      throw new BadRequestException('roundNumber must be a positive integer');
    }

    return this.allotmentService.compareTrialAndProduction(roundNum);
  }

  /**
   * Get allotment statistics for a round
   *
   * Returns counts by:
   * - Status (ALLOTTED, TEMPORARY_ADMITTED, PERMANENT_ADMITTED, etc.)
   * - Trial vs production
   *
   * @param roundId - Allotment round ID
   * @returns Statistics object
   */
  @Get('stats/:roundId')
  @ApiOperation({
    summary: 'Get allotment statistics',
    description:
      'Retrieve statistical breakdown of allotments by status and trial/production split.',
  })
  @ApiParam({
    name: 'roundId',
    description: 'Allotment round ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Statistics retrieved successfully',
    schema: {
      example: {
        total: 1250,
        byStatus: {
          ALLOTTED: 1000,
          TEMPORARY_ADMITTED: 200,
          PERMANENT_ADMITTED: 50,
        },
        byTrial: {
          trial: 0,
          production: 1250,
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Round not found' })
  async getAllotmentStats(
    @Param('roundId') roundId: string,
  ): Promise<AllotmentStatsResult> {
    return this.allotmentClaudeService.getAllotmentStats(roundId);
  }

  /**
   * Prepare allotment data before execution
   *
   * Optional setup that:
   * 1. Prepares vacancies for production rounds
   * 2. Generates category ranklists
   *
   * @param dto - Round ID, academic year, user ID
   * @returns Preparation status
   */
  @Post('prepare/:roundId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Prepare data for allotment',
    description:
      'Pre-allotment setup: prepare vacancies and generate category ranklists. Optional before executeAllotment().',
  })
  @ApiResponse({
    status: 200,
    description: 'Preparation completed',
    schema: {
      example: {
        vacanciesReady: true,
        ranklistsReady: true,
      },
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Preparation completed with partial success',
    schema: {
      example: {
        vacanciesReady: false,
        ranklistsReady: true,
        vacancyError: 'Error message here',
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Round not found' })
  async prepareAllotmentData(
    @Param('roundId') roundId: string,
    @Body() dto: PrepareAllotmentDataDto,
    @CurrentUser('id') userId: string,
  ): Promise<PreparationStatus> {
    return this.allotmentService.prepareAllotmentData(
      roundId,
      dto.academicYear,
      userId,
    );
  }

  /**
   * Reset allotment for a round
   *
   * ⚠️  DESTRUCTIVE OPERATION
   * - Deletes all allotment records for the round
   * - Cannot reset COMPLETED rounds
   * - Use only for trial or non-published rounds
   *
   * @param roundId - Allotment round ID
   * @returns Count of deleted records
   */
  @Post('reset/:roundId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reset allotment for a round',
    description:
      '⚠️  DANGEROUS: Deletes all allotment records. Use only for trial rounds or non-published production rounds.',
  })
  @ApiParam({
    name: 'roundId',
    description: 'Allotment round ID',
  })
  @ApiResponse({
    status: 200,
    description: 'Allotment reset successfully',
    schema: {
      example: {
        deletedCount: 1250,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Cannot reset completed round',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Round not found' })
  async resetAllotment(
    @Param('roundId') roundId: string,
  ): Promise<AllotmentResetResult> {
    await this.rounds.requireIdle(roundId);
    return this.allotmentClaudeService.resetAllotment(roundId);
  }
}
