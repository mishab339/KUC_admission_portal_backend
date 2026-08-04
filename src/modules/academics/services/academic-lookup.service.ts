import { Injectable, NotFoundException } from '@nestjs/common';
import { AcademicStream } from '../entities/plusTwo/academic-stream.entity';
import { EducationBoard } from '../entities/plusTwo/education-board.entity';
import { In, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { BoardStream } from '../entities/plusTwo/board-stream.entity';
import { BoardStreamSection } from '../entities/plusTwo/board-stream-section.entity';
import { SectionSubject } from '../entities/plusTwo/section-subject.entity';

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
    @InjectRepository(SectionSubject)
    private readonly boardStreamSectionSubRepo: Repository<SectionSubject>,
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
  ): Promise<SectionSubject[]> {
    return this.boardStreamSectionSubRepo.find({
      where: { id: In(ids) },
      relations: ['section', 'subject'],
    });
  }

  async getSectionAndSubject(
    id: number,
  ): Promise<SectionSubject | null> {
    return this.boardStreamSectionSubRepo.findOne({
      where: { id },
      relations: { section: true, subject: true },
    });
  }

  async findAllSectionSubjects(): Promise<SectionSubject[]> {
    return await this.boardStreamSectionSubRepo.find({
      relations: { subject: true, section: true },
    });
  }
}
