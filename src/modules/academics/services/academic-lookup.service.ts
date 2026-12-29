import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AcademicStream } from '@/modules/academics/entities/plusTwo/academic-stream.entity';
import { EducationBoard } from '@/modules/academics/entities/plusTwo/education-board.entity';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { BoardStream } from '@/modules/academics/entities/plusTwo/board-stream.entity';
import { BoardSection } from '@/modules/academics/entities/plusTwo/board-section.entity';
import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';
import { Section } from '@/modules/academics/entities/plusTwo/section.entity';
import { AddBoardSectionsDto } from '@/modules/academics/dto/add-board-section.dto';
import { AddSectionSubjectsDto } from '@/modules/academics/dto/add-section-subject.dto';
import { Subject } from '@/modules/academics/entities/plusTwo/academic-subject.entity';

@Injectable()
export class AcademicLookupService {
  constructor(
    @InjectRepository(EducationBoard)
    private readonly educationBoardRepo: Repository<EducationBoard>,
    @InjectRepository(AcademicStream)
    private readonly academicStreamRepo: Repository<AcademicStream>,
    @InjectRepository(BoardStream)
    private readonly boardStreamRepo: Repository<BoardStream>,
    @InjectRepository(BoardSection)
    private readonly boardSectionRepo: Repository<BoardSection>,
    @InjectRepository(SectionSubject)
    private readonly sectionSubRepo: Repository<SectionSubject>,
    @InjectRepository(Section)
    private readonly sectionRepo: Repository<Section>,
    @InjectRepository(Subject)
    private readonly subjectRepo: Repository<Subject>,
    private readonly dataSource: DataSource,
  ) {}

  async addStreamsToBoard(
    boardId: number,
    streamIds: number[],
  ): Promise<BoardStream[]> {
    if (!streamIds || streamIds.length === 0) {
      throw new BadRequestException('At least one streamId must be provided.');
    }

    // Deduplicate incoming stream IDs
    const uniqueStreamIds = [...new Set(streamIds)];

    // 1. Verify that the Board exists
    const board = await this.educationBoardRepo.findOne({
      where: { id: boardId },
    });
    if (!board) {
      throw new NotFoundException(
        `Education Board with ID ${boardId} not found.`,
      );
    }

    // 2. Verify that all requested Streams exist
    const existingStreams = await this.academicStreamRepo.findBy({
      id: In(uniqueStreamIds),
    });

    if (existingStreams.length !== uniqueStreamIds.length) {
      const foundIds = existingStreams.map((s) => s.id);
      const missingIds = uniqueStreamIds.filter((id) => !foundIds.includes(id));
      throw new NotFoundException(
        `Academic Streams not found for IDs: [${missingIds.join(', ')}]`,
      );
    }

    // 3. Find existing mappings to prevent duplicates
    const existingMappings = await this.boardStreamRepo.find({
      where: {
        boardId,
        streamId: In(uniqueStreamIds),
      },
    });

    const existingStreamIds = existingMappings.map((m) => m.streamId);

    // Filter out streams that are already mapped to this board
    const newStreamIdsToMap = uniqueStreamIds.filter(
      (id) => !existingStreamIds.includes(id),
    );

    // If all provided streams are already assigned, return existing mappings
    if (newStreamIdsToMap.length === 0) {
      return existingMappings;
    }

    // 4. Create and save new mappings inside a transaction
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const newEntities = newStreamIdsToMap.map((streamId) =>
        queryRunner.manager.create(BoardStream, {
          boardId,
          streamId,
        }),
      );

      const savedEntities = await queryRunner.manager.save(
        BoardStream,
        newEntities,
      );

      await queryRunner.commitTransaction();

      // Return both existing and newly added mappings
      return [...existingMappings, ...savedEntities];
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      throw new InternalServerErrorException(
        `Failed to attach streams to board: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  async addSectionsToBoard(
    boardId: number,
    dto: AddBoardSectionsDto,
  ): Promise<BoardSection[]> {
    // 1. Verify Board existence
    const board = await this.educationBoardRepo.findOneBy({ id: boardId });
    if (!board) {
      throw new NotFoundException(
        `Education Board with ID ${boardId} not found.`,
      );
    }

    // 2. Extract and validate distinct section IDs
    const sectionIds = [...new Set(dto.sections.map((s) => s.sectionId))];
    const existingSections = await this.sectionRepo.findBy({
      isActive: true,
      id: In(sectionIds),
    });

    if (existingSections.length !== sectionIds.length) {
      const foundIds = existingSections.map((s) => s.id);
      const missing = sectionIds.filter((id) => !foundIds.includes(id));
      throw new NotFoundException(
        `Sections not found for IDs: [${missing.join(', ')}]`,
      );
    }

    const sectionMap = new Map(existingSections.map((s) => [s.id, s]));

    // 3. Collect and validate provided boardStreamIds
    const streamIds = [
      ...new Set(
        dto.sections
          .map((s) => s.boardStreamId)
          .filter((id): id is number => id !== undefined && id !== null),
      ),
    ];

    if (streamIds.length > 0) {
      const existingStreams = await this.boardStreamRepo.findBy({
        id: In(streamIds),
      });

      if (existingStreams.length !== streamIds.length) {
        const foundStreamIds = existingStreams.map((st) => st.id);
        const missingStreams = streamIds.filter(
          (id) => !foundStreamIds.includes(id),
        );
        throw new NotFoundException(
          `BoardStreams not found for IDs: [${missingStreams.join(', ')}]`,
        );
      }

      // Ensure streams belong to the target board
      const invalidBoardStreams = existingStreams.filter(
        (st) => st.boardId !== boardId,
      );
      if (invalidBoardStreams.length > 0) {
        throw new BadRequestException(
          `Some boardStreamIds do not belong to Board ID ${boardId}.`,
        );
      }
    }

    // 4. Custom validation rule: "Part 3" requires `boardStreamId`
    for (const item of dto.sections) {
      const section = sectionMap.get(item.sectionId);
      const isPart3 =
        section?.code === 'PART_3' || section?.code === 'ELECTIVE_PART_3';

      if (isPart3 && !item.boardStreamId) {
        throw new BadRequestException(
          `Section '${section?.sectionName}' (ID: ${item.sectionId}) requires a valid boardStreamId.`,
        );
      }
    }

    // 5. Transactional bulk insert
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const entitiesToSave = dto.sections.map((item) =>
        queryRunner.manager.create(BoardSection, {
          boardId,
          sectionId: item.sectionId,
          boardStreamId: item.boardStreamId || null,
          displayOrder: item.displayOrder ?? 1,
          minSubject: item.minSubject ?? 1,
          maxSubject: item.maxSubject ?? 1,
          isRequired: item.isRequired ?? true,
          isSelectable: item.isSelectable ?? false, // Added property mapping
        }),
      );

      const savedBoardSections = await queryRunner.manager.save(
        BoardSection,
        entitiesToSave,
      );

      await queryRunner.commitTransaction();
      return savedBoardSections;
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      throw new InternalServerErrorException(
        `Failed to save board sections: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Bulk adds subjects to a specific BoardSection mapping
   */
  async addSubjectsToBoardSection(
    boardSectionId: number, // BoardSection PK
    dto: AddSectionSubjectsDto,
  ): Promise<SectionSubject[]> {
    if (!dto.subjects || dto.subjects.length === 0) {
      throw new BadRequestException('At least one subject must be provided.');
    }

    // 1. Verify BoardSection existence
    const boardSection = await this.boardSectionRepo.findOneBy({
      id: boardSectionId,
    });

    if (!boardSection) {
      throw new NotFoundException(
        `BoardSection configuration with ID ${boardSectionId} not found.`,
      );
    }

    // 2. Validate distinct subject IDs against Subject Master
    const subjectIds = [...new Set(dto.subjects.map((s) => s.subjectId))];
    const existingSubjects = await this.subjectRepo.findBy({
      id: In(subjectIds),
    });

    if (existingSubjects.length !== subjectIds.length) {
      const foundIds = existingSubjects.map((s) => s.id);
      const missingIds = subjectIds.filter((id) => !foundIds.includes(id));
      throw new NotFoundException(
        `Subjects not found for IDs: [${missingIds.join(', ')}]`,
      );
    }

    // 3. Check for existing subject mappings to prevent duplicates
    const existingMappings = await this.sectionSubRepo.find({
      where: { boardSectionId, subjectId: In(subjectIds) },
    });

    if (existingMappings.length > 0) {
      const duplicateIds = existingMappings.map((m) => m.subjectId);
      throw new BadRequestException(
        `Subjects with IDs [${duplicateIds.join(', ')}] are already assigned to this section.`,
      );
    }

    // 4. Save entities inside a single database transaction
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const entitiesToSave = dto.subjects.map((item) =>
        queryRunner.manager.create(SectionSubject, {
          boardSectionId, // BoardSection ID
          subjectId: item.subjectId,
          totalMark: item.totalMark ?? 100,
          isOptional: item.isOptional ?? false,
        }),
      );

      const savedSectionSubjects = await queryRunner.manager.save(
        SectionSubject,
        entitiesToSave,
      );

      await queryRunner.commitTransaction();
      return savedSectionSubjects;
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      throw new InternalServerErrorException(
        `Failed to add subjects to board section: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Fetch all mapped subjects for a specific BoardSection
   */
  async getSubjectsByBoardSection(boardSectionId: number): Promise<Subject[]> {
    const result = await this.sectionSubRepo.find({
      where: { boardSectionId },
      relations: { subject: true },
    });

    return result.map((item) => item.subject);
  }

  async findAllBoard(): Promise<EducationBoard[]> {
    return this.educationBoardRepo.find({
      where: {
        isActive: true,
        streamMappings: { isActive: true, stream: { isActive: true } },
      },
    });
  }

  async findBoardById(id: number): Promise<EducationBoard> {
    const board = await this.educationBoardRepo.findOneBy({
      id,
      isActive: true,
    });

    if (!board) {
      throw new NotFoundException('Education board not found.');
    }

    return board;
  }

  async findAllStream(): Promise<AcademicStream[]> {
    return this.academicStreamRepo.find({
      where: { isActive: true },
      order: { streamName: 'ASC' },
    });
  }

  async findStreamById(id: number): Promise<AcademicStream> {
    const stream = await this.academicStreamRepo.findOneBy({
      id,
      isActive: true,
    });

    if (!stream) {
      throw new NotFoundException('stream not found.');
    }
    return stream;
  }

  /**
   * Fetch all master sections (active only by default)
   */
  async getAllMasterSections(onlyActive = true): Promise<Section[]> {
    return this.sectionRepo.find({
      where: onlyActive ? { isActive: true } : {},
      order: { displayOrder: 'ASC' },
    });
  }

  async getMasterSectionById(id: number): Promise<Section> {
    const section = await this.sectionRepo.findOne({ where: { id } });
    if (!section) {
      throw new NotFoundException(`Section with ID ${id} not found.`);
    }
    return section;
  }

  /**
   * Fetch all configured sections for a specific Education Board
   * Loads related master Section and BoardStream mapping details.
   */
  async getSectionsByBoardId(boardId: number) {
    const boardSections = await this.boardSectionRepo.find({
      where: { boardId },
      relations: {
        section: true,
        sectionSubjects: { subject: true },
        boardStream: {
          stream: true,
        },
      },
      order: {
        displayOrder: 'ASC',
      },
    });

    if (!boardSections || boardSections.length === 0) {
      throw new NotFoundException(
        `No sections configured for Board ID ${boardId}.`,
      );
    }

    // return boardSections.map((item) => item.section);
    return boardSections;
  }

  async getStreamsByBoard(boardId: number): Promise<AcademicStream[]> {
    const rows = await this.boardStreamRepo.find({
      where: {
        boardId,
        isActive: true,
        board: { isActive: true },
        stream: { isActive: true },
      },
      relations: { stream: true },
    });
    return rows.map((x) => x.stream);
  }
  async getBoardSections(
    boardId: number,
    streamId?: number,
  ): Promise<BoardSection[]> {
    const board = await this.findBoardById(boardId);
    const common = { boardId, isActive: true, section: { isActive: true } };
    const mapping =
      streamId === undefined
        ? null
        : await this.boardStreamRepo.findOne({
            where: {
              boardId,
              streamId,
              isActive: true,
              stream: { isActive: true },
            },
          });
    if (streamId !== undefined && !mapping)
      throw new BadRequestException(
        'Inactive or invalid stream for this board',
      );
    const configuredSections = await this.boardSectionRepo.find({
      where: [
        { ...common, boardStreamId: IsNull() },
        ...(mapping ? [{ ...common, boardStreamId: mapping.id }] : []),
      ],
      relations: { section: true, sectionSubjects: { subject: true } },
      order: { displayOrder: 'ASC', id: 'ASC' },
    });
    const rows = configuredSections.filter((entry) =>
      entry.isActive !== false &&
      !(board.code === 'VHSE' && entry.section.code === 'VOCATIONAL_PRACTICAL'),
    );
    if (
      !rows.length ||
      new Set(rows.map((x) => x.sectionId)).size !== rows.length
    )
      throw new BadRequestException('Missing or overlapping sections');
    for (const row of rows) {
      const slots = row.sectionSubjects.filter(
        (x) => x.isActive && x.subject.isActive,
      );
      row.sectionSubjects = slots;
      const codes = slots.map(
        (x) => x.subject.equivalentCode ?? x.subject.subjectCode,
      );
      if (
        !slots.length ||
        new Set(codes).size !== codes.length ||
        row.minSubject < 0 ||
        row.maxSubject < 1 ||
        row.minSubject > row.maxSubject ||
        row.minSubject > slots.length ||
        slots.filter((x) => x.isCompulsory).length > row.maxSubject ||
        slots.some(
          (x, i) =>
            !Number.isInteger(x.totalMark) ||
            x.totalMark < 1 ||
            (x.isOptional && x.isCompulsory) ||
            !/^[A-Z][A-Z0-9_]{0,19}$/.test(codes[i]) ||
            (row.section.code === 'ENGLISH' && codes[i] !== 'ENG') ||
            (row.section.code === 'ADDITIONAL_LANGUAGE' &&
              (!x.subject.isLanguage || codes[i] === 'ENG')),
        )
      )
        throw new BadRequestException(
          'Invalid configuration for section ' + row.section.sectionName,
        );
    }
    return rows;
  }
  getBoardSectionsSubject(boardId: number, streamId?: number) {
    return this.getBoardSections(boardId, streamId);
  }

  async getSectionSubjectsBySubjectIds(
    subjectIds: number[],
    boardSectionIds: number[],
  ): Promise<SectionSubject[]> {
    if (!subjectIds.length || !boardSectionIds.length) return [];

    return await this.sectionSubRepo.find({
      where: {
        subjectId: In(subjectIds),
        boardSectionId: In(boardSectionIds),
      },
      relations: {
        subject: true,
        boardSection: {
          section: true,
        },
      },
    });
  }

  /**
   * Looks up SectionSubject rows directly by their own IDs,
   * scoped to the provided boardSectionIds.
   * Used during student submission where the frontend sends sectionSubjectId.
   */
  async getSectionSubjectsByIds(
    sectionSubjectIds: number[],
    boardSectionIds: number[],
  ): Promise<SectionSubject[]> {
    if (!sectionSubjectIds.length || !boardSectionIds.length) return [];

    return this.sectionSubRepo.find({
      where: {
        id: In(sectionSubjectIds),
        boardSectionId: In(boardSectionIds),
      },
      relations: {
        subject: true,
        boardSection: { section: true },
      },
    });
  }

  async getSectionAndSubject(id: number): Promise<SectionSubject | null> {
    return this.sectionSubRepo.findOne({
      where: { id },
      relations: { boardSection: { section: true }, subject: true },
    });
  }

  async findAllSectionSubjects(): Promise<SectionSubject[]> {
    const flatData = await this.sectionSubRepo.find({
      relations: { subject: true },
      select: {
        id: true,
        boardSectionId: true,
        subject: {
          subjectName: true,
          isLanguage: true,
        },
      },
    });

    const groupedMap = flatData.reduce(
      (acc, current) => {
        const sectionId = current.boardSectionId;

        if (!acc[sectionId]) {
          acc[sectionId] = {
            sectionId: sectionId,
            subjects: [],
          };
        }

        acc[sectionId].subjects.push({
          value: current.id,
          label: current.subject.subjectName,
          isLanguage: current.subject.isLanguage,
        });
        return acc;
      },
      {} as Record<number, any>,
    );

    return Object.values(groupedMap);
  }
}
