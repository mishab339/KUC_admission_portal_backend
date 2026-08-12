import {
    BadRequestException,
    ConflictException,
    Injectable,
    Logger,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { EducationBoard } from '../entities/plusTwo/education-board.entity';
import { AcademicStream } from '../entities/plusTwo/academic-stream.entity';
import { BoardStream } from '../entities/plusTwo/board-stream.entity';
import { Section } from '../entities/plusTwo/section.entity';
import { Subject } from '../entities/plusTwo/academic-subject.entity';
import { CreateBoardDto } from '../dto/create-board.dto';
import { UpdateBoardDto } from '../dto/update-board.dto';
import { CreateStreamDto } from '../dto/create-stream.dto';
import { CreateStreamAndAssignDto } from '../dto/create-stream-and-assign.dto';
import { UpdateStreamDto } from '../dto/update-stream.dto';
import { CreateSectionDto } from '../dto/create-section.dto';
import { UpdateSectionDto } from '../dto/update-section.dto';
import { CreateSubjectDto } from '../dto/create-subject.dto';
import { UpdateSubjectDto } from '../dto/update-subject.dto';
import { AddBoardSectionAdminDto } from '../dto/add-board-section-admin.dto';
import { AddSectionSubjectAdminDto } from '../dto/add-section-subject-admin.dto';
import { BoardSection } from '../entities/plusTwo/board-section.entity';
import { SectionSubject } from '../entities/plusTwo/section-subject.entity';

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
    ) { }

    // ──────────── BOARD ────────────

    async createBoard(dto: CreateBoardDto): Promise<EducationBoard> {
        const existing = await this.boardRepo.findOneBy({ name: dto.name });
        if (existing) {
            throw new ConflictException(
                `Education Board with name "${dto.name}" already exists.`,
            );
        }

        const board = this.boardRepo.create(dto);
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

        // 2. Collect and validate all referenced section IDs
        const sectionIds = [...new Set(dto.sections.map((s) => s.sectionId))];
        const existingSections = await this.sectionRepo.findBy({
            id: In(sectionIds),
        });
        if (existingSections.length !== sectionIds.length) {
            const found = existingSections.map((s) => s.id);
            const missing = sectionIds.filter((id) => !found.includes(id));
            throw new NotFoundException(
                `Sections not found for IDs: [${missing.join(', ')}]`,
            );
        }

        // 3. Collect and validate all referenced boardStreamIds
        const boardStreamIds = [
            ...new Set(
                dto.sections
                    .map((s) => s.boardStreamId)
                    .filter((id): id is number => id != null),
            ),
        ];

        if (boardStreamIds.length) {
            const existingBoardStreams = await this.boardStreamRepo.findBy({
                id: In(boardStreamIds),
            });

            if (existingBoardStreams.length !== boardStreamIds.length) {
                const found = existingBoardStreams.map((bs) => bs.id);
                const missing = boardStreamIds.filter((id) => !found.includes(id));
                throw new NotFoundException(
                    `BoardStream mappings not found for IDs: [${missing.join(', ')}]`,
                );
            }

            // Ensure every boardStream actually belongs to this board
            const wrongBoard = existingBoardStreams.filter(
                (bs) => bs.boardId !== boardId,
            );
            if (wrongBoard.length) {
                throw new BadRequestException(
                    `BoardStream IDs [${wrongBoard.map((bs) => bs.id).join(', ')}] do not belong to Board id=${boardId}.`,
                );
            }
        }

        // 4. Skip entries that already exist (boardId + sectionId + boardStreamId)
        const alreadyMapped = await this.boardSectionRepo.find({
            where: dto.sections.map((s) => ({
                boardId,
                sectionId: s.sectionId,
                boardStreamId: s.boardStreamId,
            })),
        });

        const isDuplicate = (entry: (typeof dto.sections)[number]) =>
            alreadyMapped.some(
                (m) =>
                    m.sectionId === entry.sectionId &&
                    (m.boardStreamId ?? null) === (entry.boardStreamId ?? null),
            );

        const toInsert = dto.sections.filter((s) => !isDuplicate(s));

        if (!toInsert.length) {
            this.logger.log(
                `All sections already mapped to board id=${boardId}. Nothing to insert.`,
            );
            return alreadyMapped;
        }

        // 5. Transactional bulk insert
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const entities = toInsert.map((item) =>
                queryRunner.manager.create(BoardSection, {
                    boardId,
                    sectionId: item.sectionId,
                    boardStreamId: item.boardStreamId ?? null,
                    displayOrder: item.displayOrder ?? 1,
                    minSubject: item.minSubject ?? 1,
                    maxSubject: item.maxSubject ?? 1,
                    isRequired: item.isRequired ?? true,
                    isSelectable: item.isSelectable ?? false,
                }),
            );

            const saved = await queryRunner.manager.save(BoardSection, entities);
            await queryRunner.commitTransaction();

            this.logger.log(
                `Added ${saved.length} section(s) to board id=${boardId}`,
            );

            return [...alreadyMapped, ...saved];
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw new BadRequestException(
                `Failed to add sections to board: ${error.message}`,
            );
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * List all sections configured for a board, with their stream and subject info.
     */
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
            },
            order: { displayOrder: 'ASC' },
        });
    }

    /**
     * Remove a single board-section mapping by its own ID.
     */
    async removeBoardSection(boardSectionId: number): Promise<{ message: string }> {
        const entry = await this.boardSectionRepo.findOneBy({ id: boardSectionId });
        if (!entry) {
            throw new NotFoundException(
                `BoardSection with id ${boardSectionId} not found.`,
            );
        }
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
        });
        if (existingSubjects.length !== subjectIds.length) {
            const found = existingSubjects.map((s) => s.id);
            const missing = subjectIds.filter((id) => !found.includes(id));
            throw new NotFoundException(
                `Subjects not found for IDs: [${missing.join(', ')}]`,
            );
        }

        // 4. Check for already-mapped subjects in this section
        const alreadyMapped = await this.sectionSubjectRepo.findBy({
            boardSectionId,
            subjectId: In(subjectIds),
        });
        if (alreadyMapped.length) {
            const duplicates = alreadyMapped.map((m) => m.subjectId);
            throw new BadRequestException(
                `Subjects [${duplicates.join(', ')}] are already assigned to BoardSection id=${boardSectionId}.`,
            );
        }

        // 5. Transactional bulk insert
        const queryRunner = this.dataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const entities = dto.subjects.map((item) =>
                queryRunner.manager.create(SectionSubject, {
                    boardSectionId,
                    subjectId: item.subjectId,
                    totalMark: item.totalMark ?? 100,
                    isOptional: item.isOptional ?? false,
                }),
            );

            const saved = await queryRunner.manager.save(SectionSubject, entities);
            await queryRunner.commitTransaction();

            this.logger.log(
                `Added ${saved.length} subject(s) to BoardSection id=${boardSectionId}`,
            );

            return saved;
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw new BadRequestException(
                `Failed to add subjects to board section: ${error.message}`,
            );
        } finally {
            await queryRunner.release();
        }
    }

    /**
     * Get all subjects mapped to a board section, with subject details.
     */
    async getSubjectsByBoardSection(boardSectionId: number): Promise<SectionSubject[]> {
        const boardSection = await this.boardSectionRepo.findOneBy({ id: boardSectionId });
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
        return { message: `Subject "${entry.subject?.subjectName ?? subjectId}" removed from board section successfully.` };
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
            const savedStream = await queryRunner.manager.save(AcademicStream, stream);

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
            sectionCode: dto.sectionCode,
        });
        if (existingCode) {
            throw new ConflictException(
                `Section with code "${dto.sectionCode}" already exists.`,
            );
        }

        const section = this.sectionRepo.create(dto);
        const saved = await this.sectionRepo.save(section);
        this.logger.log(
            `Section created: ${saved.sectionName} (id=${saved.id})`,
        );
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

        if (dto.sectionCode && dto.sectionCode !== section.sectionCode) {
            const codeConflict = await this.sectionRepo.findOneBy({
                sectionCode: dto.sectionCode,
            });
            if (codeConflict) {
                throw new ConflictException(
                    `Section with code "${dto.sectionCode}" already exists.`,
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
            await this.subjectRepo.remove(subject);
        } catch {
            throw new BadRequestException(
                `Cannot delete Subject id=${id}. It may be referenced by section-subject mappings.`,
            );
        }
        this.logger.log(`Subject deleted: id=${id}`);
        return { message: 'Subject deleted successfully.' };
    }
}
