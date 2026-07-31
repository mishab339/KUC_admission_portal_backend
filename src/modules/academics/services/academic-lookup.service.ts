import { Injectable, NotFoundException } from '@nestjs/common';
import { AcademicStream } from '../entities/academic-stream.entity';
import { EducationBoard } from '../entities/education-board.entity';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { BoardStream } from '../entities/board-stream.entity';
import { BoardStreamSection } from '../entities/board-stream-section.entity';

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

  async getStreamsByBoard(
    boardId: number,
  ): Promise<{ id: number; name: string }[]> {
    const mappings = await this.boardStreamRepo.find({
      where: { boardId },
      relations: {
        stream: true,
      },
      order: {
        stream: {
          streamName: 'ASC',
        },
      },
    });

    return mappings.map(({ stream }) => ({
      id: stream.id,
      name: stream.streamName,
    }));
  }

  async getSectionWithSubject(
    boardStreamId: number,
  ): Promise<BoardStreamSection[]> {
    return this.boardStreamSectionRepo.find({
      where: {
        boardStreamId,
      },
      relations: {
        subjects: {
          subject: true, // assuming BoardsStreamSubject has ManyToOne -> Subject
        },
      },
      order: {
        displayOrder: 'ASC',
        // subjectMappings: {
        //   displayOrder: 'ASC', // if available
        // },
      },
    });
  }
}
