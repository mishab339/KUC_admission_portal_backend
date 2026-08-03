import { Injectable, NotFoundException } from '@nestjs/common';
import { AcademicStream } from '../entities/plustwo/academic-stream.entity';
import { EducationBoard } from '../entities/plustwo/education-board.entity';
import { In, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { BoardStream } from '../entities/plustwo/board-stream.entity';
import { BoardStreamSection } from '../entities/plustwo/board-stream-section.entity';
import { BoardsStreamSectionSubject } from '../entities/plustwo/board-stream-section-subject.entity';

@Injectable()
export class AcademicLookupService {
  constructor(
    @InjectRepository(EducationBoard)
    private readonly educationBoardRepo: Repository<EducationBoard>,
    @InjectRepository(AcademicStream)
    private readonly academicStreamRepo: Repository<AcademicStream>,
    @InjectRepository(BoardStream)
    private readonly boardStreamRepo: Repository<BoardStream>,
    @InjectRepository(BoardStreamSection)
    private readonly boardStreamSectionRepo: Repository<BoardStreamSection>,
    @InjectRepository(BoardsStreamSectionSubject)
    private readonly boardStreamSectionSubRepo: Repository<BoardsStreamSectionSubject>,
  ) {}

  async findAllBoard(): Promise<EducationBoard[]> {
    return this.educationBoardRepo.find({
      where: {
        isActive: true,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  async findBoardById(id: number): Promise<EducationBoard> {
    const board = await this.educationBoardRepo.findOneBy({ id });

    if (!board) {
      throw new NotFoundException('Education board not found.');
    }

    return board;
  }

  async findAllStream(): Promise<AcademicStream[]> {
    return this.academicStreamRepo.find({
      order: { streamName: 'ASC' },
    });
  }

  async findStreamById(id: number): Promise<AcademicStream> {
    const stream = await this.academicStreamRepo.findOneBy({
      id,
    });

    if (!stream) {
      throw new NotFoundException('stream not found.');
    }
    return stream;
  }

  async getStreamsByBoard(boardId: number): Promise<BoardStream[]> {
    const mappings = await this.boardStreamRepo.find({
      where: { boardId },
      relations: ['stream'],
      order: {
        stream: {
          streamName: 'ASC',
        },
      },
    });

    return mappings;
  }

  async getSections(boardStreamId: number): Promise<BoardStreamSection[]> {
    return this.boardStreamSectionRepo.find({
      where: { boardStreamId },
      order: { displayOrder: 'ASC' },
    });
  }

  async getSectionWithSubject(
    boardStreamId: number,
  ): Promise<BoardStreamSection[]> {
    return this.boardStreamSectionRepo.find({
      where: { boardStreamId },
      relations: { subjects: { subject: true } },
      select: { subjects: { id: true } },
      order: { displayOrder: 'ASC' },
    });
  }

  async getSectionAndSubjects(
    ids: number[],
  ): Promise<BoardsStreamSectionSubject[]> {
    return this.boardStreamSectionSubRepo.find({
      where: { id: In(ids) },
      relations: ['section', 'subject'],
    });
  }

  async getSectionAndSubject(
    id: number,
  ): Promise<BoardsStreamSectionSubject | null> {
    return this.boardStreamSectionSubRepo.findOne({
      where: { id },
      relations: { section: true, subject: true },
    });
  }

  async findAllSectionSubjects(): Promise<BoardsStreamSectionSubject[]> {
    return await this.boardStreamSectionSubRepo.find({
      relations: { subject: true, section: true },
    });
  }
}
