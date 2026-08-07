import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseArrayPipe,
  ParseBoolPipe,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { EducationBoard } from '../entities/plusTwo/education-board.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AcademicStream } from '../entities/plusTwo/academic-stream.entity';
import { AcademicLookupService } from '../services/academic-lookup.service';
import { SectionSubject } from '../entities/plusTwo/section-subject.entity';
import { AddStreamsToBoardDto } from '../dto/add-stream-to-board.dto';
import { Public } from '../../auth/decorator/public.decorator';
import { AddBoardSectionsDto } from '../dto/add-board-section.dto';
import { AddSectionSubjectsDto } from '../dto/add-section-subject.dto';

@Public()
@Controller('/academic/lookup')
export class AcademicLookupController {
  constructor(private readonly academicLookupService: AcademicLookupService) {}

  @Post(':boardId/streams')
  @Public()
  async addStreamsToBoard(
    @Param('boardId', ParseIntPipe) boardId: number,
    @Body() dto: AddStreamsToBoardDto,
  ) {
    return this.academicLookupService.addStreamsToBoard(boardId, dto.streamIds);
  }

  @Post(':boardId/sections')
  async addSectionsToBoard(
    @Param('boardId', ParseIntPipe) boardId: number,
    @Body() dto: AddBoardSectionsDto,
  ) {
    return this.academicLookupService.addSectionsToBoard(boardId, dto);
  }

  /**
   * POST /board-sections/:sectionId/subjects
   * Link an array of subjects to a configured BoardSection
   */
  @Post(':sectionId/subjects')
  async addSubjects(
    @Param('sectionId', ParseIntPipe) sectionId: number,
    @Body() dto: AddSectionSubjectsDto,
  ) {
    return this.academicLookupService.addSubjectsToBoardSection(sectionId, dto);
  }

  /**
   * GET /board-sections/:sectionId/subjects
   * Retrieve all mapped subjects for a BoardSection
   */
  @Get(':sectionId/subjects')
  async getSubjects(@Param('sectionId', ParseIntPipe) sectionId: number) {
    return this.academicLookupService.getSubjectsByBoardSection(sectionId);
  }

  @Get('/boards')
  findAllBoards() {
    return this.academicLookupService.findAllBoard();
  }

  @Get('/boards/:id')
  findBoardById(@Param('id', ParseIntPipe) id: number) {
    return this.academicLookupService.findBoardById(id);
  }

  @Get('/streams')
  @Public()
  findAllStreams() {
    return this.academicLookupService.findAllStream();
  }

  @Get('/streams/:id')
  findStreamById(@Param('id', ParseIntPipe) id: number) {
    return this.academicLookupService.findStreamById(id);
  }
  @Get('/boards/:boardId/streams')
  getStreamsByBoard(@Param('boardId', ParseIntPipe) boardId: number) {
    return this.academicLookupService.getStreamsByBoard(boardId);
  }

  @Get('/boards/streams/:boardStreamId/sections')
  getSectionWithSubject(
    @Param('boardStreamId', ParseIntPipe) boardStreamId: number,
  ) {
    return this.academicLookupService.getSectionWithSubject(boardStreamId);
  }

  @Get('/section/subject/:id')
  getSectionAndSubject(@Param('id') id: number) {
    return this.academicLookupService.getSectionAndSubject(id);
  }

  @Get('/section/subject')
  getSectionSubjects(): Promise<SectionSubject[]> {
    return this.academicLookupService.findAllSectionSubjects();
  }

  /**
   * GET /sections
   * Fetch all master sections
   * Optional Query: /sections?onlyActive=true
   */
  @Get('sections')
  async getAllSections(
    @Query('onlyActive', new ParseBoolPipe({ optional: true }))
    onlyActive?: boolean,
  ) {
    return this.academicLookupService.getAllMasterSections(onlyActive ?? true);
  }

  /**
   * GET /sections/board/:boardId
   * Fetch configured sections for a given Board ID (with Stream info)
   */
  @Get('board/:boardId')
  async getSectionsByBoard(@Param('boardId', ParseIntPipe) boardId: number) {
    return this.academicLookupService.getSectionsByBoardId(boardId);
  }

  /**
   * GET /sections/:id
   * Fetch a single master section by ID
   */
  @Get(':id')
  async getSectionById(@Param('id', ParseIntPipe) id: number) {
    return this.academicLookupService.getMasterSectionById(id);
  }
}
