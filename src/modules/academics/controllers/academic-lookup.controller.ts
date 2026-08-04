import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseArrayPipe,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { EducationBoard } from '../entities/plusTwo/education-board.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AcademicStream } from '../entities/plusTwo/academic-stream.entity';
import { AcademicLookupService } from '../services/academic-lookup.service';
import { SectionSubject } from '../entities/plusTwo/section-subject.entity';

@Controller('/academic/lookup')
export class AcademicLookupController {
  constructor(private readonly academicLookupService: AcademicLookupService) {}

  @Get('/boards')
  findAllBoards() {
    return this.academicLookupService.findAllBoard();
  }

  @Get('/boards/:id')
  findBoardById(@Param('id', ParseIntPipe) id: number) {
    return this.academicLookupService.findBoardById(id);
  }

  @Get('/streams')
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
}
