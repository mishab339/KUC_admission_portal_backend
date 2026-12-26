import { ApplicantSubjectMark } from '../entities/applicant-subject-mark.entity';
import { ApplicantAcademic } from '../entities/applicant-academic.entity';
import { Course } from '@/modules/courses/entities/course.entity';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { EducationBoard } from '@/modules/academics/entities/plusTwo/education-board.entity';
import { AcademicStream } from '@/modules/academics/entities/plusTwo/academic-stream.entity';
import { BoardStream } from '@/modules/academics/entities/plusTwo/board-stream.entity';
import { Section } from '@/modules/academics/entities/plusTwo/section.entity';
import { Subject } from '@/modules/academics/entities/plusTwo/academic-subject.entity';
import { CreateBoardDto } from '@/modules/academics/dto/create-board.dto';
import { UpdateBoardDto } from '@/modules/academics/dto/update-board.dto';
import { CreateStreamDto } from '@/modules/academics/dto/create-stream.dto';
import { CreateStreamAndAssignDto } from '@/modules/academics/dto/create-stream-and-assign.dto';
import { UpdateStreamDto } from '@/modules/academics/dto/update-stream.dto';
import { CreateSectionDto } from '@/modules/academics/dto/create-section.dto';
import { UpdateSectionDto } from '@/modules/academics/dto/update-section.dto';
import { CreateSubjectDto } from '@/modules/academics/dto/create-subject.dto';
import { UpdateSubjectDto } from '@/modules/academics/dto/update-subject.dto';
import { AddBoardSectionAdminDto, UpdateBoardSectionDto } from '@/modules/academics/dto/add-board-section-admin.dto';
import { AddSectionSubjectAdminDto, UpdateSectionSubjectDto } from '@/modules/academics/dto/add-section-subject-admin.dto';
import { BoardSection } from '@/modules/academics/entities/plusTwo/board-section.entity';
import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';

// ─────────────────────────────────────────────────────────────────────────────
//  Education Board
// ─────────────────────────────────────────────────────────────────────────────

@Injectable()
export class AcademicAdminService {
  private readonly logger = new Logger(AcademicAdminService.name);

  constructor(
    @InjectRepository(EducationBoard)
    private readonly boardRepo: Repository<EducationBoard>,

    @InjectRepository(AcademicStream)
    private readonly streamRepo: Repository<AcademicStream>,

    @InjectRepository(BoardStream)
    private readonly boardStreamRepo: Repository<BoardStream>,

    @InjectRepository(BoardSection)
    private readonly boardSectionRepo: Repository<BoardSection>,

    @InjectRepository(SectionSubject)
    private readonly sectionSubjectRepo: Repository<SectionSubject>,

    @InjectRepository(Section)
    private readonly sectionRepo: Repository<Section>,

    @InjectRepository(Subject)
    private readonly subjectRepo: Repository<Subject>,

    private readonly dataSource: DataSource,
  ) {}

  // ──────────── BOARD ────────────

  async createBoard(dto: CreateBoardDto): Promise<EducationBoard> {
    const existing = await this.boardRepo.findOneBy({ name: dto.name });
    if (existing) {
      throw new ConflictException(
        `Education Board with name "${dto.name}" already exists.`,
      );
    }

    const boardBody = {
      ...dto,
      isActive: dto.isActive ?? true,
    };

    const board = this.boardRepo.create(boardBody);
    const saved = await this.boardRepo.save(board);
    this.logger.log(`Board created: ${saved.name} (id=${saved.id})`);
    return saved;
  }

  async findAllBoards(): Promise<EducationBoard[]> {
    return this.boardRepo.find({ order: { name: 'ASC' } });
  }

  async findBoardById(id: number): Promise<EducationBoard> {
    const board = await this.boardRepo.findOne({
      where: { id },
      relations: { streamMappings: { stream: true } },
    });
    if (!board) {
      throw new NotFoundException(`Education Board with id ${id} not found.`);
    }
    return board;
  }

  async updateBoard(id: number, dto: UpdateBoardDto): Promise<EducationBoard> {
    const board = await this.findBoardById(id);

    if (dto.name && dto.name !== board.name) {
      const nameConflict = await this.boardRepo.findOneBy({ name: dto.name });
      if (nameConflict) {
        throw new ConflictException(
          `Education Board with name "${dto.name}" already exists.`,
        );
      }
    }

    Object.assign(board, dto);
    const updated = await this.boardRepo.save(board);
    this.logger.log(`Board updated: id=${id}`);
    return updated;
  }

  async removeBoard(id: number): Promise<{ message: string }> {
    const board = await this.findBoardById(id);
    try {
      await this.boardRepo.remove(board);
    } catch {
      throw new BadRequestException(
        `Cannot delete Board id=${id}. It may be referenced by existing data.`,
      );
    }
    this.logger.log(`Board deleted: id=${id}`);
    return { message: 'Education Board deleted successfully.' };
  }

  // ──────────── BOARD SECTIONS ────────────

  /**
   * Attach one or more sections to a board.
   *
   * Two kinds of sections:
   *  - Common  : apply to ALL streams on this board → boardStreamId is null
   *  - Stream-specific : apply only to a particular stream → boardStreamId required
   *
   * Duplicate entries (same boardId + sectionId + boardStreamId) are skipped.
   */
  async addSectionsToBoard(
    boardId: number,
    dto: AddBoardSectionAdminDto,
  ): Promise<BoardSection[]> {
    // 1. Verify board exists
    const board = await this.boardRepo.findOneBy({ id: boardId });
    if (!board) {
      throw new NotFoundException(
        `Education Board with id ${boardId} not found.`,
      );
    }

    if (
      new Set(dto.sections.map((x) => [x.sectionId, x.streamId ?? 0].join(':')))
        .size !== dto.sections.length
    )
      throw new BadRequestException('Duplicate section for stream');
    for (const section of dto.sections) {
      if (
        (section.minSubject ?? 1) > (section.maxSubject ?? 1) ||
        (section.isRequired === true && section.minSubject === 0)
      )
        throw new BadRequestException('Invalid section limits');
      
    }
    const sectionIds = [...new Set(dto.sections.map((s) => s.sectionId))];
    const existingSections = await this.sectionRepo.findBy({
      id: In(sectionIds),
      isActive: true,
    });

    if (existingSections.length !== sectionIds.length) {
      const found = existingSections.map((s) => s.id);
      const missing = sectionIds.filter((id) => !found.includes(id));
      throw new NotFoundException(
        `Sections not found for IDs: [${missing.join(', ')}]`,
      );
    }

    // 3. Collect and validate all referenced boardStreamIds
    const streamIds = [
      ...new Set(
        dto.sections
          .map((s) => s.streamId)
          .filter((id): id is number => id != null),
      ),
    ];

    // Map to easily lookup boardStreamId by streamId
    const streamToBoardStreamMap = new Map<number, number>();

    if (streamIds.length) {
      const existingBoardStreams = await this.boardStreamRepo.findBy({
        streamId: In(streamIds),
        boardId: boardId,
        isActive: true,
        stream: { isActive: true },
      });

      const foundStreamIds = existingBoardStreams.map((item) => item.streamId);
      const missingStreamIds = streamIds.filter(
        (streamId) => !foundStreamIds.includes(streamId),
      );

      if (missingStreamIds.length) {
        throw new NotFoundException(
          `BoardStream mappings not found for stream IDs: [${missingStreamIds.join(', ')}] on Board id=${boardId}`,
        );
      }

      existingBoardStreams.forEach((item) =>
        streamToBoardStreamMap.set(item.streamId, item.id),
      );
    }

    const sectionWithResolvedIds = dto.sections.map((item) => ({
      ...item,
      resolvedBoardStreamId: item.streamId
        ? (streamToBoardStreamMap.get(item.streamId) ?? null)
        : null,
    }));

    return this.dataSource.transaction(async (manager) => {
      await manager.findOneOrFail(EducationBoard, {
        where: { id: boardId },
        lock: { mode: 'pessimistic_write' },
      });
      const existing = await manager.findBy(BoardSection, {
        boardId,
        sectionId: In(sectionIds),
      });
      const alreadyMapped: BoardSection[] = [];
      const toInsert = sectionWithResolvedIds.filter((item, i) => {
        const overlaps = (sectionId: number, stream: number | null) =>
          sectionId === item.sectionId &&
          (stream === null ||
            item.resolvedBoardStreamId === null ||
            stream === item.resolvedBoardStreamId);
        if (
          sectionWithResolvedIds
            .slice(0, i)
            .some((x) => overlaps(x.sectionId, x.resolvedBoardStreamId))
        )
          throw new BadRequestException('Common and stream sections overlap');
        const match = existing.find((x) =>
          overlaps(x.sectionId, x.boardStreamId),
        );
        if (!match) return true;
        if (match.boardStreamId !== item.resolvedBoardStreamId)
          throw new BadRequestException('Common and stream sections overlap');
        alreadyMapped.push(match);
        return false;
      });
      const entities = toInsert.map((item) =>
        manager.create(BoardSection, {
          boardId,
          sectionId: item.sectionId,
          boardStreamId: item.resolvedBoardStreamId ?? null,
          displayOrder: item.displayOrder ?? 1,
          minSubject: item.minSubject ?? 1,
          maxSubject: item.maxSubject ?? 1,
          isRequired: item.isRequired ?? (item.minSubject ?? 1) > 0,
          isSelectable: item.isSelectable ?? false,
        }),
      );

      return [
        ...alreadyMapped,
        ...(await manager.save(BoardSection, entities)),
      ];
    });
  }

  /**
   * List all sections configured for a board, with their stream and subject info.
   */
  async removeBoardStream(id: number) {
    await this.dataSource.transaction(async (manager) => {
      const mapping = await manager.findOne(BoardStream, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!mapping) throw new NotFoundException('Board stream not found');
      if (await manager.existsBy(BoardSection, { boardStreamId: id }))
        throw new ConflictException('Remove the stream-specific sections before unlinking this stream.');
      if (await manager.existsBy(ApplicantAcademic, {
        boardId: mapping.boardId, streamId: mapping.streamId,
      })) throw new ConflictException('This board and stream are in use by applicants.');
      await manager.remove(BoardStream, mapping);
    });
  }

  async updateBoardSection(id: number, dto: UpdateBoardSectionDto) {
    return this.dataSource.transaction(async (manager) => {
      const section = await manager.findOne(BoardSection, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!section) throw new NotFoundException('Board section not found');
      manager.merge(BoardSection, section, dto);
      if (section.minSubject > section.maxSubject || (section.isRequired && !section.minSubject))
        throw new BadRequestException('Invalid section limits');
      const compulsoryCount = await manager.countBy(SectionSubject, {
        boardSectionId: id, isActive: true, isCompulsory: true,
      });
      if (compulsoryCount > section.maxSubject)
        throw new BadRequestException('Maximum is below the number of compulsory subjects.');
      return manager.save(BoardSection, section);
    });
  }

  async getSectionsByBoard(boardId: number): Promise<BoardSection[]> {
    const board = await this.boardRepo.findOneBy({ id: boardId });
    if (!board) {
      throw new NotFoundException(
        `Education Board with id ${boardId} not found.`,
      );
    }

    return this.boardSectionRepo.find({
      where: { boardId },
      relations: {
        section: true,
        boardStream: { stream: true },
        sectionSubjects: { subject: true },
      },
      order: { displayOrder: 'ASC' },
    });
  }

  /**
   * Remove a single board-section mapping by its own ID.
   */
  async removeBoardSection(
    boardSectionId: number,
  ): Promise<{ message: string }> {
    const entry = await this.boardSectionRepo.findOneBy({ id: boardSectionId });
    if (!entry) {
      throw new NotFoundException(
        `BoardSection with id ${boardSectionId} not found.`,
      );
    }
    if (await this.sectionSubjectRepo.existsBy({ boardSectionId }))
      throw new ConflictException('Remove the linked subjects before removing this section.');
    try {
      await this.boardSectionRepo.remove(entry);
    } catch {
      throw new BadRequestException(
        `Cannot delete BoardSection id=${boardSectionId}. It may be referenced by subject mappings.`,
      );
    }
    this.logger.log(`BoardSection id=${boardSectionId} removed.`);
    return { message: 'Board section removed successfully.' };
  }

  // ──────────── BOARD SECTION SUBJECTS ────────────

  /**
   * Add subjects to a board section.
   * Duplicate subject entries (same boardSectionId + subjectId) are rejected.
   */
  async addSubjectsToBoardSection(
    boardSectionId: number,
    dto: AddSectionSubjectAdminDto,
  ): Promise<SectionSubject[]> {
    if (!dto.subjects.length) {
      throw new BadRequestException('At least one subject must be provided.');
    }

    // 1. Verify the board section exists, load its board + section name for error messages
    const boardSection = await this.boardSectionRepo.findOne({
      where: { id: boardSectionId },
      relations: { section: true },
    });
    if (!boardSection) {
      throw new NotFoundException(
        `BoardSection with id ${boardSectionId} not found.`,
      );
    }

    // 2. Deduplicate incoming subject IDs
    const subjectIds = [...new Set(dto.subjects.map((s) => s.subjectId))];
    if (subjectIds.length !== dto.subjects.length) {
      throw new BadRequestException(
        'Duplicate subjectIds found in the request.',
      );
    }

    // 3. Verify all subjects exist
    const existingSubjects = await this.subjectRepo.findBy({
      id: In(subjectIds),
      isActive: true,
    });
    if (existingSubjects.length !== subjectIds.length) {
      const found = existingSubjects.map((s) => s.id);
      const missing = subjectIds.filter((id) => !found.includes(id));
      throw new NotFoundException(
        `Subjects not found for IDs: [${missing.join(', ')}]`,
      );
    }

    if (
      dto.subjects.some(
        (subject) =>
          !Number.isInteger(subject.totalMark) ||
          subject.totalMark < 1 ||
          (subject.isOptional && subject.isCompulsory),
      )
    )
      throw new BadRequestException(
        'Invalid subject maximum or conflicting selection flags',
      );
    return this.dataSource.transaction(async (manager) => {
      const locked = await manager.findOneOrFail(BoardSection, {
        where: { id: boardSectionId },
        lock: { mode: 'pessimistic_write' },
      });

      const current = await manager.find(SectionSubject, {
        where: { boardSectionId },
        relations: { subject: true },
      });

      const all = [...current.map((x) => x.subject), ...existingSubjects];
      const codes = all.map((x) => x.equivalentCode ?? x.subjectCode);
      if (new Set(codes).size !== codes.length)
        throw new BadRequestException(
          'Duplicate or equivalent subject in this section',
        );

      if (
        (boardSection.section.code === 'ENGLISH' &&
          codes.some((code) => code !== 'ENG')) ||
        (boardSection.section.code === 'ADDITIONAL_LANGUAGE' &&
          all.some((x, i) => !x.isLanguage || codes[i] === 'ENG'))
      )
        throw new BadRequestException('Subject does not match section role');
      if (
        current.filter((x) => x.isActive && x.isCompulsory).length +
          dto.subjects.filter((x) => x.isCompulsory).length >
        locked.maxSubject
      )
        throw new BadRequestException('Too many compulsory subjects');
      const entities = dto.subjects.map((item) =>
        manager.create(SectionSubject, {
          boardSectionId,
          subjectId: item.subjectId,
          totalMark: item.totalMark,
          isCompulsory: item.isCompulsory ?? false,
          includeInQualifyingTotal: item.includeInQualifyingTotal ?? true,
          isOptional: item.isOptional ?? false,
        }),
      );

      return manager.save(SectionSubject, entities);
    });
  }

  /**
   * Get all subjects mapped to a board section, with subject details.
   */
  async getSubjectsByBoardSection(
    boardSectionId: number,
  ): Promise<SectionSubject[]> {
    const boardSection = await this.boardSectionRepo.findOneBy({
      id: boardSectionId,
    });
    if (!boardSection) {
      throw new NotFoundException(
        `BoardSection with id ${boardSectionId} not found.`,
      );
    }

    return this.sectionSubjectRepo.find({
      where: { boardSectionId },
      relations: { subject: true },
      order: { id: 'ASC' },
    });
  }

  async updateSectionSubject(
    boardSectionId: number,
    subjectId: number,
    dto: UpdateSectionSubjectDto,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const section = await manager.findOne(BoardSection, {
        where: { id: boardSectionId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!section) throw new NotFoundException('Board section not found');

      const assignment = await manager.findOne(SectionSubject, {
        where: { boardSectionId, subjectId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!assignment) throw new NotFoundException('Subject is not assigned to this section.');

      const changesMarks =
        (dto.totalMark !== undefined && dto.totalMark !== assignment.totalMark) ||
        (dto.includeInQualifyingTotal !== undefined &&
          dto.includeInQualifyingTotal !== assignment.includeInQualifyingTotal);
      if (changesMarks && await manager.existsBy(ApplicantSubjectMark, { sectionSubjectId: assignment.id }))
        throw new ConflictException(
          'Student marks already exist. Maximum marks and inclusion in the qualifying total cannot be changed.',
        );

      const wasCompulsory = assignment.isCompulsory;
      manager.merge(SectionSubject, assignment, dto);
      if (assignment.isOptional && assignment.isCompulsory)
        throw new BadRequestException('A subject cannot be both optional and compulsory.');
      if (assignment.isActive && assignment.isCompulsory && !wasCompulsory) {
        const compulsoryCount = await manager.countBy(SectionSubject, {
          boardSectionId, isActive: true, isCompulsory: true,
        });
        if (compulsoryCount >= section.maxSubject)
          throw new BadRequestException('Too many compulsory subjects for this section.');
      }
      return manager.save(SectionSubject, assignment);
    });
  }

  /**
   * Remove a single subject from a board section.
   */
  async removeSubjectFromBoardSection(
    boardSectionId: number,
    subjectId: number,
  ): Promise<{ message: string }> {
    const entry = await this.sectionSubjectRepo.findOne({
      where: { boardSectionId, subjectId },
      relations: { subject: true },
    });
    if (!entry) {
      throw new NotFoundException(
        `Subject id=${subjectId} is not mapped to BoardSection id=${boardSectionId}.`,
      );
    }

    try {
      await this.sectionSubjectRepo.remove(entry);
    } catch {
      throw new BadRequestException(
        `Cannot remove subject id=${subjectId} from BoardSection id=${boardSectionId}. It may be in use by applicant records.`,
      );
    }

    this.logger.log(
      `Subject id=${subjectId} removed from BoardSection id=${boardSectionId}.`,
    );
    return {
      message: `Subject "${entry.subject?.subjectName ?? subjectId}" removed from board section successfully.`,
    };
  }

  // ──────────── STREAM ────────────

  async createStream(dto: CreateStreamDto): Promise<AcademicStream> {
    const existing = await this.streamRepo.findOneBy({
      streamName: dto.streamName,
    });
    if (existing) {
      throw new ConflictException(
        `Academic Stream "${dto.streamName}" already exists.`,
      );
    }

    const stream = this.streamRepo.create(dto);
    const saved = await this.streamRepo.save(stream);
    this.logger.log(`Stream created: ${saved.streamName} (id=${saved.id})`);
    return saved;
  }

  async findAllStreams(): Promise<AcademicStream[]> {
    return this.streamRepo.find({ order: { streamName: 'ASC' } });
  }

  async findStreamById(id: number): Promise<AcademicStream> {
    const stream = await this.streamRepo.findOne({
      where: { id },
      relations: { boardMappings: { board: true } },
    });
    if (!stream) {
      throw new NotFoundException(`Academic Stream with id ${id} not found.`);
    }
    return stream;
  }

  async updateStream(
    id: number,
    dto: UpdateStreamDto,
  ): Promise<AcademicStream> {
    const stream = await this.findStreamById(id);

    if (dto.streamName && dto.streamName !== stream.streamName) {
      const conflict = await this.streamRepo.findOneBy({
        streamName: dto.streamName,
      });
      if (conflict) {
        throw new ConflictException(
          `Academic Stream "${dto.streamName}" already exists.`,
        );
      }
    }

    Object.assign(stream, dto);
    const updated = await this.streamRepo.save(stream);
    this.logger.log(`Stream updated: id=${id}`);
    return updated;
  }

  async removeStream(id: number): Promise<{ message: string }> {
    const stream = await this.findStreamById(id);
    try {
      await this.streamRepo.remove(stream);
    } catch {
      throw new BadRequestException(
        `Cannot delete Stream id=${id}. It may be referenced by existing board/stream mappings.`,
      );
    }
    this.logger.log(`Stream deleted: id=${id}`);
    return { message: 'Academic Stream deleted successfully.' };
  }

  /**
   * Create a brand-new stream and optionally assign it to one or more boards.
   * The stream creation and all board mappings are committed in one transaction.
   */
  async createStreamAndAssignToBoard(
    dto: CreateStreamAndAssignDto,
  ): Promise<{ stream: AcademicStream; boardStreams: BoardStream[] }> {
    // 1. Guard duplicate stream name
    const existing = await this.streamRepo.findOneBy({
      streamName: dto.streamName,
    });
    if (existing) {
      throw new ConflictException(
        `Academic Stream "${dto.streamName}" already exists.`,
      );
    }

    const boardIds = dto.boardIds?.length ? [...new Set(dto.boardIds)] : [];

    // 2. Verify all requested boards exist upfront
    if (boardIds.length) {
      const boards = await this.boardRepo.findBy({ id: In(boardIds) });
      if (boards.length !== boardIds.length) {
        const found = boards.map((b) => b.id);
        const missing = boardIds.filter((id) => !found.includes(id));
        throw new NotFoundException(
          `Education Boards not found for IDs: [${missing.join(', ')}]`,
        );
      }
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 3. Create the stream
      const stream = queryRunner.manager.create(AcademicStream, {
        streamName: dto.streamName,
      });
      const savedStream = await queryRunner.manager.save(
        AcademicStream,
        stream,
      );

      // 4. Create board-stream mappings for each board
      let savedMappings: BoardStream[] = [];
      if (boardIds.length) {
        const entities = boardIds.map((boardId) =>
          queryRunner.manager.create(BoardStream, {
            boardId,
            streamId: savedStream.id,
          }),
        );
        savedMappings = await queryRunner.manager.save(BoardStream, entities);
      }

      await queryRunner.commitTransaction();

      this.logger.log(
        `Stream "${savedStream.streamName}" (id=${savedStream.id}) created` +
          (boardIds.length
            ? ` and assigned to board(s): [${boardIds.join(', ')}]`
            : ', no boards assigned'),
      );

      return { stream: savedStream, boardStreams: savedMappings };
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new BadRequestException(
        `Failed to create stream: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Assign one or more existing streams to a board.
   * Skips duplicates silently and returns all current mappings.
   */
  async assignStreamsToBoard(
    boardId: number,
    streamIds: number[],
  ): Promise<BoardStream[]> {
    if (!streamIds.length) {
      throw new BadRequestException('At least one streamId must be provided.');
    }

    const uniqueIds = [...new Set(streamIds)];

    // 1. Verify board
    const board = await this.boardRepo.findOneBy({ id: boardId });
    if (!board) {
      throw new NotFoundException(
        `Education Board with id ${boardId} not found.`,
      );
    }

    // 2. Verify all streams exist
    const streams = await this.streamRepo.findBy({ id: In(uniqueIds) });
    if (streams.length !== uniqueIds.length) {
      const found = streams.map((s) => s.id);
      const missing = uniqueIds.filter((id) => !found.includes(id));
      throw new NotFoundException(
        `Streams not found for IDs: [${missing.join(', ')}]`,
      );
    }

    // 3. Find already-existing mappings to skip
    const existing = await this.boardStreamRepo.findBy({
      boardId,
      streamId: In(uniqueIds),
    });
    const existingStreamIds = existing.map((m) => m.streamId);
    const toCreate = uniqueIds.filter((id) => !existingStreamIds.includes(id));

    if (!toCreate.length) {
      this.logger.log(
        `All streams already assigned to board id=${boardId}. Nothing to do.`,
      );
      return existing;
    }

    // 4. Bulk insert new mappings
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const entities = toCreate.map((streamId) =>
        queryRunner.manager.create(BoardStream, { boardId, streamId }),
      );
      const saved = await queryRunner.manager.save(BoardStream, entities);
      await queryRunner.commitTransaction();

      this.logger.log(
        `Assigned ${saved.length} stream(s) to board id=${boardId}`,
      );

      return [...existing, ...saved];
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      throw new BadRequestException(
        `Failed to assign streams to board: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  // ──────────── SECTION ────────────

  async createSection(dto: CreateSectionDto): Promise<Section> {
    const existingName = await this.sectionRepo.findOneBy({
      sectionName: dto.sectionName,
    });
    if (existingName) {
      throw new ConflictException(
        `Section with name "${dto.sectionName}" already exists.`,
      );
    }

    const existingCode = await this.sectionRepo.findOneBy({
      code: dto.code,
    });
    if (existingCode) {
      throw new ConflictException(
        `Section with code "${dto.code}" already exists.`,
      );
    }

    const section = this.sectionRepo.create(dto);
    const saved = await this.sectionRepo.save(section);
    this.logger.log(`Section created: ${saved.sectionName} (id=${saved.id})`);
    return saved;
  }

  async findAllSections(onlyActive = false): Promise<Section[]> {
    return this.sectionRepo.find({
      where: onlyActive ? { isActive: true } : {},
      order: { displayOrder: 'ASC' },
    });
  }

  async findSectionById(id: number): Promise<Section> {
    const section = await this.sectionRepo.findOneBy({ id });
    if (!section) {
      throw new NotFoundException(`Section with id ${id} not found.`);
    }
    return section;
  }

  async updateSection(id: number, dto: UpdateSectionDto): Promise<Section> {
    const section = await this.findSectionById(id);

    if (dto.sectionName && dto.sectionName !== section.sectionName) {
      const nameConflict = await this.sectionRepo.findOneBy({
        sectionName: dto.sectionName,
      });
      if (nameConflict) {
        throw new ConflictException(
          `Section with name "${dto.sectionName}" already exists.`,
        );
      }
    }

    Object.assign(section, dto);
    const updated = await this.sectionRepo.save(section);
    this.logger.log(`Section updated: id=${id}`);
    return updated;
  }

  async removeSection(id: number): Promise<{ message: string }> {
    const section = await this.findSectionById(id);
    try {
      await this.sectionRepo.remove(section);
    } catch {
      throw new BadRequestException(
        `Cannot delete Section id=${id}. It may be in use by board configurations.`,
      );
    }
    this.logger.log(`Section deleted: id=${id}`);
    return { message: 'Section deleted successfully.' };
  }

  // ──────────── SUBJECT ────────────

  async createSubject(dto: CreateSubjectDto): Promise<Subject> {
    if (await this.subjectRepo.findOneBy({ subjectCode: dto.subjectCode }))
      throw new ConflictException('Subject code already exists');
    if (dto.equivalentCode) {
      const canonical = await this.subjectRepo.findOneBy({
        subjectCode: dto.equivalentCode,
        isActive: true,
      });
      if (!canonical || canonical.equivalentCode)
        throw new BadRequestException('Expected a canonical subject');
      dto.groupCodes = canonical.groupCodes ?? [];
      dto.isLanguage = canonical.isLanguage;
    }
    const existing = await this.subjectRepo.findOneBy({
      subjectName: dto.subjectName,
    });
    if (existing) {
      throw new ConflictException(
        `Subject "${dto.subjectName}" already exists.`,
      );
    }

    const subject = this.subjectRepo.create(dto);
    const saved = await this.subjectRepo.save(subject);
    this.logger.log(`Subject created: ${saved.subjectName} (id=${saved.id})`);
    return saved;
  }

  async findAllSubjects(): Promise<Subject[]> {
    return this.subjectRepo.find({ order: { subjectName: 'ASC' } });
  }

  async findSubjectById(id: number): Promise<Subject> {
    const subject = await this.subjectRepo.findOneBy({ id });
    if (!subject) {
      throw new NotFoundException(`Subject with id ${id} not found.`);
    }
    return subject;
  }

  async updateSubject(id: number, dto: UpdateSubjectDto): Promise<Subject> {
    const subject = await this.findSubjectById(id);

    if (
      ['subjectCode', 'equivalentCode', 'groupCodes', 'isLanguage'].some(
        (key) => Object.hasOwn(dto, key),
      )
    )
      throw new BadRequestException('Only subject display names can be edited');
    if (dto.subjectName && dto.subjectName !== subject.subjectName) {
      const conflict = await this.subjectRepo.findOneBy({
        subjectName: dto.subjectName,
      });
      if (conflict) {
        throw new ConflictException(
          `Subject "${dto.subjectName}" already exists.`,
        );
      }
    }

    Object.assign(subject, dto);
    const updated = await this.subjectRepo.save(subject);
    this.logger.log(`Subject updated: id=${id}`);
    return updated;
  }

  async removeSubject(id: number): Promise<{ message: string }> {
    const subject = await this.findSubjectById(id);
    try {
      if (
        await this.subjectRepo.countBy({ equivalentCode: subject.subjectCode })
      )
        throw new BadRequestException('Referenced canonical subject');
      const courses = await this.dataSource.getRepository(Course).find({
        select: {
          id: true,
          indexRule: true,
          eligibilityRule: true,
          tieBreakerSubjectName: true,
        },
      });
      if (
        courses.some(
          (c) =>
            c.tieBreakerSubjectName === subject.subjectCode ||
            JSON.stringify([c.indexRule, c.eligibilityRule]).includes(
              subject.subjectCode + '"',
            ),
        )
      )
        throw new BadRequestException('Referenced by a course rule');
      await this.subjectRepo.remove(subject);
    } catch (e) {
      if (e instanceof BadRequestException) throw e;
      throw new BadRequestException(
        `Cannot delete Subject id=${id}. It may be referenced by section-subject mappings.`,
      );
    }
    this.logger.log(`Subject deleted: id=${id}`);
    return { message: 'Subject deleted successfully.' };
  }
}
