import {Permissions} from '@/modules/auth/decorator/permissions.decorator';
import {PermissionModule as GrantModule} from '@/modules/section-staffs/enum/permission-module.enum';
import {PermissionAction as GrantAction} from '@/modules/section-staffs/enum/permission-action.enum';
import {AcademicLookupService} from '../services/academic-lookup.service';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseBoolPipe,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { AcademicAdminService } from '@/modules/academics/services/academic-admin.service';
import { CreateBoardDto } from '@/modules/academics/dto/create-board.dto';
import { UpdateBoardDto } from '@/modules/academics/dto/update-board.dto';
import { CreateStreamDto } from '@/modules/academics/dto/create-stream.dto';
import { CreateStreamAndAssignDto } from '@/modules/academics/dto/create-stream-and-assign.dto';
import { UpdateStreamDto } from '@/modules/academics/dto/update-stream.dto';
import { CreateSectionDto } from '@/modules/academics/dto/create-section.dto';
import { UpdateSectionDto } from '@/modules/academics/dto/update-section.dto';
import { CreateSubjectDto } from '@/modules/academics/dto/create-subject.dto';
import { UpdateSubjectDto } from '@/modules/academics/dto/update-subject.dto';
import { AddStreamsToBoardDto } from '@/modules/academics/dto/add-stream-to-board.dto';
import {
  AddBoardSectionAdminDto,
  UpdateBoardSectionDto,
} from '@/modules/academics/dto/add-board-section-admin.dto';
import { AddSectionSubjectAdminDto, UpdateSectionSubjectDto } from '@/modules/academics/dto/add-section-subject-admin.dto';
import { Public } from '@/modules/auth/decorator/public.decorator';

@ApiTags('Academic Admin')
@ApiBearerAuth()
@Roles(UserRole.ADMIN, UserRole.SECTION)
@Controller('academic/admin')
export class AcademicAdminController {
  constructor(
    private readonly academicAdminService: AcademicAdminService,
    private readonly lookup: AcademicLookupService,
  ) {}
  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('boards/:boardId/streams/:streamId/preview')
  preview(
    @Param('boardId', ParseIntPipe) boardId: number,
    @Param('streamId', ParseIntPipe) streamId: number,
  ) {
    return this.lookup.getBoardSections(boardId, streamId);
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  EDUCATION BOARD  /academic/admin/boards
  // ─────────────────────────────────────────────────────────────────────────

  @Permissions(GrantModule.SETTINGS, GrantAction.CREATE)
  @Post('boards')
  @ApiOperation({ summary: 'Create a new education board' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Board created successfully',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Board name already exists',
  })
  async createBoard(@Body() dto: CreateBoardDto) {
    const data = await this.academicAdminService.createBoard(dto);
    return {
      statusCode: HttpStatus.CREATED,
      message: 'Education Board created successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('boards')
  @ApiOperation({ summary: 'Get all education boards' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Boards retrieved successfully',
  })
  async findAllBoards() {
    const data = await this.academicAdminService.findAllBoards();
    return {
      statusCode: HttpStatus.OK,
      message: 'Education Boards retrieved successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('boards/:id')
  @ApiOperation({ summary: 'Get a single education board by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Board retrieved successfully',
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Board not found' })
  async findBoard(@Param('id', ParseIntPipe) id: number) {
    const data = await this.academicAdminService.findBoardById(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'Education Board retrieved successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.UPDATE)
  @Patch('boards/:id')
  @ApiOperation({ summary: 'Update an education board' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Board updated successfully',
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Board not found' })
  async updateBoard(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBoardDto,
  ) {
    const data = await this.academicAdminService.updateBoard(id, dto);
    return {
      statusCode: HttpStatus.OK,
      message: 'Education Board updated successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.DELETE)
  @Delete('boards/:id')
  @ApiOperation({ summary: 'Delete an education board' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Board deleted successfully',
  })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Board not found' })
  async removeBoard(@Param('id', ParseIntPipe) id: number) {
    const result = await this.academicAdminService.removeBoard(id);
    return {
      statusCode: HttpStatus.OK,
      ...result,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  ACADEMIC STREAM  /academic/admin/streams
  // ─────────────────────────────────────────────────────────────────────────

  @Permissions(GrantModule.SETTINGS, GrantAction.CREATE)
  @Post('streams')
  @ApiOperation({ summary: 'Create a new academic stream' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Stream created successfully',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Stream name already exists',
  })
  async createStream(@Body() dto: CreateStreamDto) {
    const data = await this.academicAdminService.createStream(dto);
    return {
      statusCode: HttpStatus.CREATED,
      message: 'Academic Stream created successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('streams')
  @ApiOperation({ summary: 'Get all academic streams' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Streams retrieved successfully',
  })
  async findAllStreams() {
    const data = await this.academicAdminService.findAllStreams();
    return {
      statusCode: HttpStatus.OK,
      message: 'Academic Streams retrieved successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('streams/:id')
  @ApiOperation({ summary: 'Get a single stream by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Stream retrieved successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Stream not found',
  })
  async findStream(@Param('id', ParseIntPipe) id: number) {
    const data = await this.academicAdminService.findStreamById(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'Academic Stream retrieved successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.UPDATE)
  @Patch('streams/:id')
  @ApiOperation({ summary: 'Update an academic stream' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Stream updated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Stream not found',
  })
  async updateStream(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStreamDto,
  ) {
    const data = await this.academicAdminService.updateStream(id, dto);
    return {
      statusCode: HttpStatus.OK,
      message: 'Academic Stream updated successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.DELETE)
  @Delete('streams/:id')
  @ApiOperation({ summary: 'Delete an academic stream' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Stream deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Stream not found',
  })
  async removeStream(@Param('id', ParseIntPipe) id: number) {
    const result = await this.academicAdminService.removeStream(id);
    return {
      statusCode: HttpStatus.OK,
      ...result,
    };
  }

  /**
   * POST /academic/admin/streams/create-and-assign
   * Create a new stream and immediately link it to a board in one atomic operation.
   */
  @Permissions(GrantModule.SETTINGS, GrantAction.CREATE)
  @Post('streams/create-and-assign')
  @ApiOperation({
    summary:
      'Create a new stream and optionally assign it to one or more boards',
    description:
      'Creates the stream and all board-stream mappings atomically. boardIds is optional — omit it to create an unassigned stream.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Stream created (and assigned if boardIds provided)',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'One or more boards not found',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Stream name already exists',
  })
  async createStreamAndAssign(@Body() dto: CreateStreamAndAssignDto) {
    const data =
      await this.academicAdminService.createStreamAndAssignToBoard(dto);
    const boardMsg = dto.boardIds?.length
      ? ` and assigned to board(s): [${dto.boardIds.join(', ')}]`
      : '';
    return {
      statusCode: HttpStatus.CREATED,
      message: `Stream "${data.stream.streamName}" created${boardMsg}.`,
      data,
    };
  }

  /**
   * POST /academic/admin/boards/:boardId/streams
   * Assign one or more existing streams to an existing board.
   */
  @Permissions(GrantModule.SETTINGS, GrantAction.CREATE)
  @Post('boards/:boardId/streams')
  @ApiOperation({
    summary: 'Assign existing streams to a board',
    description:
      'Links streams to the board. Already-assigned streams are skipped silently.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Streams assigned to board',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Board or stream(s) not found',
  })
  async assignStreamsToBoard(
    @Param('boardId', ParseIntPipe) boardId: number,
    @Body() dto: AddStreamsToBoardDto,
  ) {
    const data = await this.academicAdminService.assignStreamsToBoard(
      boardId,
      dto.streamIds,
    );
    return {
      statusCode: HttpStatus.CREATED,
      message: `Streams assigned to board id=${boardId} successfully.`,
      data,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  BOARD SECTIONS  /academic/admin/boards/:boardId/sections
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * POST /academic/admin/boards/:boardId/sections
   *
   * Attach sections to a board.
   * - Common sections  → omit boardStreamId  (applies to all streams)
   * - Stream-specific  → include boardStreamId (applies only to that stream)
   *
   * Example body:
   * {
   *   "sections": [
   *     { "sectionId": 1 },                                          ← common
   *     { "sectionId": 2, "boardStreamId": 3, "isSelectable": true } ← stream-specific
   *   ]
   * }
   */
  @Permissions(GrantModule.SETTINGS, GrantAction.CREATE)
  @Post('boards/:boardId/sections')
  @ApiOperation({
    summary: 'Add sections to a board',
    description:
      'Common sections (no boardStreamId) apply to all streams. Stream-specific sections require a boardStreamId that belongs to this board.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Sections added to board',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Board, section(s) or boardStream not found',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'boardStreamId belongs to a different board',
  })
  async addSectionsToBoard(
    @Param('boardId', ParseIntPipe) boardId: number,
    @Body() dto: AddBoardSectionAdminDto,
  ) {
    const data = await this.academicAdminService.addSectionsToBoard(
      boardId,
      dto,
    );
    return {
      statusCode: HttpStatus.CREATED,
      message: `Sections added to board id=${boardId} successfully.`,
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('boards/:boardId/sections')
  @ApiOperation({ summary: 'Get all sections configured for a board' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Sections retrieved' })
  @ApiResponse({ status: HttpStatus.NOT_FOUND, description: 'Board not found' })
  async getSectionsByBoard(@Param('boardId', ParseIntPipe) boardId: number) {
    const data = await this.academicAdminService.getSectionsByBoard(boardId);
    return {
      statusCode: HttpStatus.OK,
      message: `Sections for board id=${boardId} retrieved successfully.`,
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.DELETE)
  @Delete('board-streams/:boardStreamId')
  @ApiOperation({ summary: 'Unlink an unused stream from its board' })
  async removeBoardStream(@Param('boardStreamId', ParseIntPipe) boardStreamId: number) {
    await this.academicAdminService.removeBoardStream(boardStreamId);
    return { statusCode: HttpStatus.OK, message: 'Stream unlinked from board.' };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.UPDATE)
  @Patch('board-sections/:boardSectionId')
  @ApiOperation({ summary: 'Update limits and selection settings for a mapped section' })
  async updateBoardSection(
    @Param('boardSectionId', ParseIntPipe) boardSectionId: number,
    @Body() dto: UpdateBoardSectionDto,
  ) {
    const data = await this.academicAdminService.updateBoardSection(boardSectionId, dto);
    return { statusCode: HttpStatus.OK, message: 'Section settings updated.', data };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.DELETE)
  @Delete('board-sections/:boardSectionId')
  @ApiOperation({ summary: 'Remove a section from a board' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Board section removed' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Board section not found',
  })
  async removeBoardSection(
    @Param('boardSectionId', ParseIntPipe) boardSectionId: number,
  ) {
    const result =
      await this.academicAdminService.removeBoardSection(boardSectionId);
    return {
      statusCode: HttpStatus.OK,
      ...result,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  BOARD SECTION SUBJECTS  /academic/admin/board-sections/:boardSectionId/subjects
  // ─────────────────────────────────────────────────────────────────────────

  /**
   * POST /academic/admin/board-sections/:boardSectionId/subjects
   *
   * Add subjects to a board section.
   * Each subject entry carries totalMark and isOptional.
   * Submitting a subject that's already mapped to this section returns 400.
   *
   * Example body:
   * {
   *   "subjects": [
   *     { "subjectId": 1, "totalMark": 100 },
   *     { "subjectId": 2, "totalMark": 50, "isOptional": true }
   *   ]
   * }
   */
  @Permissions(GrantModule.SETTINGS, GrantAction.CREATE)
  @Post('board-sections/:boardSectionId/subjects')
  @ApiOperation({
    summary: 'Add subjects to a board section',
    description:
      'Links master subjects to a specific board-section config. Duplicate subjects are rejected.',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Subjects added to board section',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'BoardSection or subject(s) not found',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Duplicate subjects in request or already mapped',
  })
  async addSubjectsToBoardSection(
    @Param('boardSectionId', ParseIntPipe) boardSectionId: number,
    @Body() dto: AddSectionSubjectAdminDto,
  ) {
    const data = await this.academicAdminService.addSubjectsToBoardSection(
      boardSectionId,
      dto,
    );
    return {
      statusCode: HttpStatus.CREATED,
      message: `${data.length} subject(s) added to board section id=${boardSectionId}.`,
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('board-sections/:boardSectionId/subjects')
  @ApiOperation({ summary: 'Get all subjects for a board section' })
  @ApiResponse({ status: HttpStatus.OK, description: 'Subjects retrieved' })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'BoardSection not found',
  })
  async getSubjectsByBoardSection(
    @Param('boardSectionId', ParseIntPipe) boardSectionId: number,
  ) {
    const data =
      await this.academicAdminService.getSubjectsByBoardSection(boardSectionId);
    return {
      statusCode: HttpStatus.OK,
      message: `Subjects for board section id=${boardSectionId} retrieved successfully.`,
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.UPDATE)
  @Patch('board-sections/:boardSectionId/subjects/:subjectId')
  @ApiOperation({ summary: 'Edit marks and selection settings for an assigned subject' })
  @ApiResponse({ status: 200, description: 'Subject settings updated' })
  @ApiResponse({ status: 409, description: 'Existing marks depend on these settings' })
  async updateSectionSubject(
    @Param('boardSectionId', ParseIntPipe) boardSectionId: number,
    @Param('subjectId', ParseIntPipe) subjectId: number,
    @Body() dto: UpdateSectionSubjectDto,
  ) {
    const data = await this.academicAdminService.updateSectionSubject(boardSectionId, subjectId, dto);
    return { statusCode: HttpStatus.OK, message: 'Subject settings updated.', data };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.DELETE)
  @Delete('board-sections/:boardSectionId/subjects/:subjectId')
  @ApiOperation({ summary: 'Remove a subject from a board section' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Subject removed from board section',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Mapping not found',
  })
  async removeSubjectFromBoardSection(
    @Param('boardSectionId', ParseIntPipe) boardSectionId: number,
    @Param('subjectId', ParseIntPipe) subjectId: number,
  ) {
    const result =
      await this.academicAdminService.removeSubjectFromBoardSection(
        boardSectionId,
        subjectId,
      );
    return {
      statusCode: HttpStatus.OK,
      ...result,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  SECTION  /academic/admin/sections
  // ─────────────────────────────────────────────────────────────────────────

  @Permissions(GrantModule.SETTINGS, GrantAction.CREATE)
  @Post('sections')
  @ApiOperation({ summary: 'Create a new master section' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Section created successfully',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Section name or code already exists',
  })
  async createSection(@Body() dto: CreateSectionDto) {
    const data = await this.academicAdminService.createSection(dto);
    return {
      statusCode: HttpStatus.CREATED,
      message: 'Section created successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('sections')
  @ApiOperation({ summary: 'Get all master sections' })
  @ApiQuery({ name: 'onlyActive', required: false, type: Boolean })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Sections retrieved successfully',
  })
  async findAllSections(
    @Query('onlyActive', new ParseBoolPipe({ optional: true }))
    onlyActive?: boolean,
  ) {
    const data = await this.academicAdminService.findAllSections(
      onlyActive ?? false,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Sections retrieved successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('sections/:id')
  @ApiOperation({ summary: 'Get a section by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Section retrieved successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Section not found',
  })
  async findSection(@Param('id', ParseIntPipe) id: number) {
    const data = await this.academicAdminService.findSectionById(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'Section retrieved successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.UPDATE)
  @Patch('sections/:id')
  @ApiOperation({ summary: 'Update a master section' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Section updated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Section not found',
  })
  async updateSection(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSectionDto,
  ) {
    const data = await this.academicAdminService.updateSection(id, dto);
    return {
      statusCode: HttpStatus.OK,
      message: 'Section updated successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.DELETE)
  @Delete('sections/:id')
  @ApiOperation({ summary: 'Delete a master section' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Section deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Section not found',
  })
  async removeSection(@Param('id', ParseIntPipe) id: number) {
    const result = await this.academicAdminService.removeSection(id);
    return {
      statusCode: HttpStatus.OK,
      ...result,
    };
  }

  // ─────────────────────────────────────────────────────────────────────────
  //  SUBJECT  /academic/admin/subjects
  // ─────────────────────────────────────────────────────────────────────────

  @Permissions(GrantModule.SETTINGS, GrantAction.CREATE)
  @Post('subjects')
  @ApiOperation({ summary: 'Create a new subject' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Subject created successfully',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Subject name already exists',
  })
  async createSubject(@Body() dto: CreateSubjectDto) {
    const data = await this.academicAdminService.createSubject(dto);
    return {
      statusCode: HttpStatus.CREATED,
      message: 'Subject created successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('subjects')
  @ApiOperation({ summary: 'Get all subjects' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Subjects retrieved successfully',
  })
  async findAllSubjects() {
    const data = await this.academicAdminService.findAllSubjects();
    return {
      statusCode: HttpStatus.OK,
      message: 'Subjects retrieved successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.VIEW)
  @Get('subjects/:id')
  @ApiOperation({ summary: 'Get a subject by ID' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Subject retrieved successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Subject not found',
  })
  async findSubject(@Param('id', ParseIntPipe) id: number) {
    const data = await this.academicAdminService.findSubjectById(id);
    return {
      statusCode: HttpStatus.OK,
      message: 'Subject retrieved successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.UPDATE)
  @Patch('subjects/:id')
  @ApiOperation({ summary: 'Update a subject' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Subject updated successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Subject not found',
  })
  async updateSubject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateSubjectDto,
  ) {
    const data = await this.academicAdminService.updateSubject(id, dto);
    return {
      statusCode: HttpStatus.OK,
      message: 'Subject updated successfully.',
      data,
    };
  }

  @Permissions(GrantModule.SETTINGS, GrantAction.DELETE)
  @Delete('subjects/:id')
  @ApiOperation({ summary: 'Delete a subject' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Subject deleted successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Subject not found',
  })
  async removeSubject(@Param('id', ParseIntPipe) id: number) {
    const result = await this.academicAdminService.removeSubject(id);
    return {
      statusCode: HttpStatus.OK,
      ...result,
    };
  }
}
