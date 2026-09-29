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
  UseGuards,
} from '@nestjs/common';
import { EducationBoard } from '@/modules/academics/entities/plusTwo/education-board.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AcademicStream } from '@/modules/academics/entities/plusTwo/academic-stream.entity';
import { AcademicLookupService } from '@/modules/academics/services/academic-lookup.service';
import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';
import { AddStreamsToBoardDto } from '@/modules/academics/dto/add-stream-to-board.dto';
import { Public } from '@/modules/auth/decorator/public.decorator';
import { AddBoardSectionsDto } from '@/modules/academics/dto/add-board-section.dto';
import { AddSectionSubjectsDto } from '@/modules/academics/dto/add-section-subject.dto';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { GetBoardSectionsQueryDto } from '@/modules/academics/dto/get-board-section-query.dto';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';

@Controller('/academic/application')
@Roles(UserRole.APPLICANT)
export class AcademicLookupController {
  constructor(private readonly academicLookupService: AcademicLookupService) {}

  @Get('boards')
  findAllBoards() {
    return this.academicLookupService.findAllBoard();
  }

  // @Get('/boards/:id')
  // findBoardById(@Param('id', ParseIntPipe) id: number) {
  //   return this.academicLookupService.findBoardById(id);
  // }

  // @Get('/streams')
  // @Public()
  // findAllStreams() {
  //   return this.academicLookupService.findAllStream();
  // }

  // @Get('/streams/:id')
  // findStreamById(@Param('id', ParseIntPipe) id: number) {
  //   return this.academicLookupService.findStreamById(id);
  // }

  @Get('/boards/:boardId/streams')
  getStreamsByBoard(@Param('boardId', ParseIntPipe) boardId: number) {
    return this.academicLookupService.getStreamsByBoard(boardId);
  }

  // @Get('sections')
  // async getAllSections(
  //   @Query('onlyActive', new ParseBoolPipe({ optional: true }))
  //   onlyActive?: boolean,
  // ) {
  //   return this.academicLookupService.getAllMasterSections(onlyActive ?? true);
  // }

  // @Get('sections/:sectionId')
  // getSectionById(@Param('sectionId', ParseIntPipe) sectionId: number) {
  //   return this.academicLookupService.getMasterSectionById(sectionId);
  // }

  // @Get('boards/:boardId/sections')
  // async getSectionsByBoard(@Param('boardId', ParseIntPipe) boardId: number) {
  //   return this.academicLookupService.getSectionsByBoardId(boardId);
  // }

  // @Get('section-subjects')
  // getSectionSubjects(): Promise<SectionSubject[]> {
  //   return this.academicLookupService.findAllSectionSubjects();
  // }

  // @Get('/section/subject/:sectionSubjectId')
  // getSectionAndSubject(@Param('sectionSubjectId') sectionSubjectId: number) {
  //   return this.academicLookupService.getSectionAndSubject(sectionSubjectId);
  // }

  // @Get('sections/:boardSectionId/subjects')
  // async getSubjects(
  //   @Param('boardSectionId', ParseIntPipe) boardSectionId: number,
  // ) {
  //   return this.academicLookupService.getSubjectsByBoardSection(boardSectionId);
  // }

  // @Get('/boards/streams/:boardId/sections')
  // getSectionWithSubject(@Param('boardId', ParseIntPipe) boardId: number) {
  //   return this.academicLookupService.getSectionWithSubject(boardId);
  // }

  @Get(':boardId/sections')
  @ApiOperation({
    summary: 'Get board sections and associated subjects',
    description:
      'Fetches common board sections, and optionally includes stream-specific sections if streamId is provided.',
  })
  @ApiParam({
    name: 'boardId',
    type: Number,
    description: 'ID of the education board',
    example: 1,
  })
  @ApiResponse({
    status: 200,
    description:
      'List of board sections with relations successfully retrieved.',
  })
  async getBoardSections(
    @Param('boardId', ParseIntPipe) boardId: number,
    @Query() query: GetBoardSectionsQueryDto,
  ) {
    return await this.academicLookupService.getBoardSectionsSubject(
      boardId,
      query.streamId,
    );
  }
}
