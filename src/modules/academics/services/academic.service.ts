import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AcademicLevel,
  ApplicantAcademic,
} from '@/modules/academics/entities/applicant-academic.entity';
import { CreateApplicantAcademicDto } from '@/modules/academics/dto/create-academic.dto';
import { InitializeAcademicDto } from '@/modules/academics/dto/initialize-academic.dto';
import { ApplicantSubjectMark } from '@/modules/academics/entities/applicant-subject-mark.entity';
import { UploadUgApplicantAcademicDto } from '@/modules/academics/dto/upload-academic.dto';
import { AcademicLookupService } from '@/modules/academics/services/academic-lookup.service';
import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';

@Injectable()
export class AcademicService {
  constructor(
    @InjectRepository(ApplicantAcademic)
    private readonly academicRepo: Repository<ApplicantAcademic>,
    @InjectRepository(ApplicantSubjectMark)
    private readonly subjectMarkRepo: Repository<ApplicantSubjectMark>,
    private readonly academicLookUpService: AcademicLookupService,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    applicationId: string,
    dto: CreateApplicantAcademicDto,
    manager?: EntityManager,
  ): Promise<ApplicantAcademic> {
    const repository =
      manager?.getRepository(ApplicantAcademic) ?? this.academicRepo;

    const academic = await repository.findOne({
      where: { applicationId, registerNumber: dto.registerNumber },
    });

    if (academic) {
      throw new ConflictException('Already submitted');
    }

    // Separate out subjectMarks so they are not spread directly onto the entity
    // const { subjectMarks, ...academicData } = dto as any;

    const newAcademic = repository.create({
      ...dto,
      applicationId,
    });

    await repository.save(newAcademic);

    return newAcademic;
  }

  async findByAppId(applicationId: string): Promise<ApplicantAcademic | null> {
    if (!applicationId) {
      throw new BadRequestException('Application ID must be provided');
    }

    return await this.academicRepo.findOne({
      where: { applicationId },
      relations: {
        educationBoard: true,
        academicStream: true,
        subjectMarks: {
          sectionSubject: { subject: true, boardSection: { section: true } },
        },
      },
    });
  }

  async initializeAcademic(
    applicationId: string,
    dto: InitializeAcademicDto,
  ): Promise<ApplicantAcademic> {
    let academic = await this.findAcademicByApplicationAndRegisterNumber(
      applicationId,
      dto.registerNumber,
    );

    if (!academic) {
      academic = this.academicRepo.create({
        applicationId,
        registerNumber: dto.registerNumber,
        levelType: AcademicLevel.HIGHER_SECONDARY, // defaults or parameters
      });
      await this.academicRepo.save(academic);
    }

    return academic;
  }

  async findAcademicByApplicationAndRegisterNumber(
    applicationId: string,
    registerNumber: string,
    manager?: EntityManager,
  ): Promise<ApplicantAcademic | null> {
    const entityManager =
      manager?.getRepository(ApplicantAcademic) ?? this.academicRepo;

    const academic = entityManager.findOneBy({
      applicationId,
      registerNumber,
    });

    return academic;
  }

  async createSubjectMarks(
    marks: Partial<ApplicantSubjectMark>[],
    manager?: EntityManager,
  ): Promise<ApplicantSubjectMark[]> {
    const markRepo = manager
      ? manager.getRepository(ApplicantSubjectMark)
      : this.subjectMarkRepo;

    const entities = markRepo.create(marks);
    return await markRepo.save(entities);
  }

  //===============================================================
  //                           UG
  //===============================================================

  async submitUgAcademic(
    applicationId: string,
    dto: UploadUgApplicantAcademicDto,
    manager?: EntityManager,
  ): Promise<ApplicantAcademic> {
    if (!dto.subjectMarks || dto.subjectMarks.length === 0) {
      throw new BadRequestException('At least one subject mark is required.');
    }

    const sectionSubjectIds = dto.subjectMarks.map(
      (item) => item.sectionSubjectId,
    );

    const englishSectionSubject = await this.dataSource
      .getRepository(SectionSubject)
      .find({
        where: {
          id: In(sectionSubjectIds),
          subject: {
            subjectCode: 'ENG',
          },
        },
        relations: ['subject'],
      });

    const englishSubjectMark = new Set(
      englishSectionSubject.map((item) => item.id),
    );

    const englishRecord = dto.subjectMarks.find((item) =>
      englishSubjectMark.has(item.sectionSubjectId),
    );

    const englishMark = englishRecord?.obtainedMarks;

    // Validate everything and get server-derived mark totals + enriched mark rows
    const { totalMaxMark, totalObtainedMark, percentage, enrichedMarks } =
      await this.validateAndCalculateAcademicMarks(dto);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // 1. Save the academic summary row
      const existingAcademic = await queryRunner.manager.findOne(
        ApplicantAcademic,
        {
          where: { applicationId, registerNumber: dto.registerNumber },
        },
      );
      if (existingAcademic) {
        throw new ConflictException('Academic details already submitted.');
      }

      const newAcademic = queryRunner.manager.create(ApplicantAcademic, {
        applicationId,
        levelType: AcademicLevel.HIGHER_SECONDARY,
        typeOfExamination: dto.typeOfExamination,
        registerNumber: dto.registerNumber,
        passingMonthYear: dto.passingMonthYear,
        streamId: dto.streamId,
        boardId: dto.boardId,
        numberOfAppearance: dto.numberOfAppearance,
        markOrGrade: dto.markOrGrade,
        isArabic: dto.isArabic ?? false,
        totalMaxMark,
        totalObtainedMark,
        percentage,
        englishMark,
      });

      const savedAcademic = await queryRunner.manager.save(
        ApplicantAcademic,
        newAcademic,
      );

      // 2. Save subject marks with correct sectionSubjectId
      const markEntities = enrichedMarks.map((m) =>
        queryRunner.manager.create(ApplicantSubjectMark, {
          academicSummaryId: savedAcademic.id,
          sectionSubjectId: m.sectionSubjectId,
          obtainedMarks: m.obtainedMarks,
          maxMarks: m.maxMarks, // server-derived from SectionSubject.totalMark
        }),
      );

      await queryRunner.manager.save(ApplicantSubjectMark, markEntities);

      await queryRunner.commitTransaction();
      return savedAcademic;
    } catch (error: any) {
      await queryRunner.rollbackTransaction();
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new BadRequestException(
        `Failed to submit academic details: ${error.message}`,
      );
    } finally {
      await queryRunner.release();
    }
  }

  //===============================================================
  //                        PRIVATE METHODS
  //===============================================================

  private async validateAndCalculateAcademicMarks(
    dto: UploadUgApplicantAcademicDto,
  ): Promise<{
    totalMaxMark: number;
    totalObtainedMark: number;
    percentage: number;
    enrichedMarks: Array<{
      sectionSubjectId: number;
      obtainedMarks: number;
      maxMarks: number;
    }>;
  }> {
    // 1. Verify board exists
    const board = await this.academicLookUpService.findBoardById(dto.boardId);
    if (!board) {
      throw new NotFoundException(
        `Education board ID ${dto.boardId} not found or inactive.`,
      );
    }

    // 2. Deduplicate and validate submitted sectionSubjectIds
    const submittedIds = dto.subjectMarks.map((s) => s.sectionSubjectId);
    const uniqueIds = new Set(submittedIds);

    if (uniqueIds.size !== submittedIds.length) {
      throw new BadRequestException(
        'Duplicate sectionSubjectIds found in the submitted marks.',
      );
    }

    // 3. Fetch board sections scoped to this board+stream combination
    //    Returns common sections + stream-specific sections for this stream only
    const boardSections = await this.academicLookUpService.getBoardSections(
      dto.boardId,
      dto.streamId,
    );

    if (!boardSections.length) {
      throw new BadRequestException(
        `No sections configured for Board ID ${dto.boardId} / Stream ID ${dto.streamId}.`,
      );
    }

    const validBoardSectionIds = new Set(boardSections.map((s) => s.id));

    // 4. Look up all submitted SectionSubject rows in one query
    const dbSectionSubjects =
      await this.academicLookUpService.getSectionSubjectsByIds(
        Array.from(uniqueIds),
        Array.from(validBoardSectionIds),
      );

    if (dbSectionSubjects.length !== uniqueIds.size) {
      const foundIds = new Set(dbSectionSubjects.map((s) => s.id));
      const invalid = Array.from(uniqueIds).filter((id) => !foundIds.has(id));
      throw new BadRequestException(
        `SectionSubject IDs not valid for this board/stream: [${invalid.join(', ')}]`,
      );
    }

    // Index by sectionSubjectId for O(1) lookup
    const sectionSubjectMap = new Map(
      dbSectionSubjects.map((ss) => [ss.id, ss]),
    );

    // 5. Validate per-subject constraints and derive maxMarks from DB
    const enrichedMarks: Array<{
      sectionSubjectId: number;
      obtainedMarks: number;
      maxMarks: number;
    }> = [];

    let derivedTotalMaxMark = 0;

    for (const markDto of dto.subjectMarks) {
      const ss = sectionSubjectMap.get(markDto.sectionSubjectId)!;
      const subjectName =
        ss.subject?.subjectName ?? `SectionSubject ID ${ss.id}`;

      // Obtained marks must not exceed what DB says is the max for this subject
      if (markDto.obtainedMarks > ss.totalMark) {
        throw new BadRequestException(
          `Obtained marks (${markDto.obtainedMarks}) for '${subjectName}' exceed ` +
            `allowed maximum (${ss.totalMark}).`,
        );
      }

      derivedTotalMaxMark += ss.totalMark;

      enrichedMarks.push({
        sectionSubjectId: ss.id,
        obtainedMarks: markDto.obtainedMarks,
        maxMarks: ss.totalMark, // always use server value
      });
    }

    // 6. Board-level ceiling check on derived max
    if (board.maxMarks && derivedTotalMaxMark > board.maxMarks) {
      throw new BadRequestException(
        `Derived total maximum marks (${derivedTotalMaxMark}) exceeds board ceiling ` +
          `(${board.maxMarks}) for ${board.name}.`,
      );
    }

    // 7. Cross-validate frontend totalObtainedMark against sum of individual marks
    const derivedObtainedMark = enrichedMarks.reduce(
      (sum, m) => sum + m.obtainedMarks,
      0,
    );

    if (Math.abs(dto.totalObtainedMark - derivedObtainedMark) > 0.01) {
      throw new BadRequestException(
        `Total obtained marks (${dto.totalObtainedMark}) does not match the sum of ` +
          `individual subject marks (${derivedObtainedMark}). Please re-check your entries.`,
      );
    }

    if (Math.abs(dto.totalMaxMark - derivedTotalMaxMark) > 0.01) {
      throw new BadRequestException(
        `Total Max marks (${dto.totalMaxMark}) does not match the sum of ` +
          `individual subject marks (${derivedTotalMaxMark}). Please re-check your entries.`,
      );
    }

    if (derivedObtainedMark > derivedTotalMaxMark) {
      throw new BadRequestException(
        `Total obtained marks (${derivedObtainedMark}) cannot exceed total maximum marks (${derivedTotalMaxMark}).`,
      );
    }

    // 8. Validate section min/max subject counts
    const sectionSubmissionCount = new Map<number, number>();
    for (const ss of dbSectionSubjects) {
      sectionSubmissionCount.set(
        ss.boardSectionId,
        (sectionSubmissionCount.get(ss.boardSectionId) ?? 0) + 1,
      );
    }

    console.log(sectionSubmissionCount);
    for (const boardSection of boardSections) {
      const submitted = sectionSubmissionCount.get(boardSection.id) ?? 0;
      const name =
        boardSection.section?.sectionName ?? `Section ID ${boardSection.id}`;

      // if (boardSection.isRequired && submitted < boardSection.minSubject) {
      if (submitted < boardSection.minSubject) {
        throw new BadRequestException(
          `Section '${name}' requires at least ${boardSection.minSubject} subject(s), ` +
            `but ${submitted} were submitted.`,
        );
      }
      if (submitted > boardSection.maxSubject) {
        throw new BadRequestException(
          `Section '${name}' allows at most ${boardSection.maxSubject} subject(s), ` +
            `but ${submitted} were submitted.`,
        );
      }
    }

    // 9. Calculate percentage
    const percentage =
      derivedTotalMaxMark > 0
        ? parseFloat(
            ((derivedObtainedMark / derivedTotalMaxMark) * 100).toFixed(2),
          )
        : 0;

    return {
      totalMaxMark: derivedTotalMaxMark,
      totalObtainedMark: derivedObtainedMark,
      percentage,
      enrichedMarks,
    };
  }
}
