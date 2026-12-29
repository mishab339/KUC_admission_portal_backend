import { isValidPassingMonth } from './say-examination';
import { isElectiveSection } from './elective-policy';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AcademicLevel,
  MarkGradeType,
  ApplicantAcademic,
} from '@/modules/academics/entities/applicant-academic.entity';
import { CreateApplicantAcademicDto } from '@/modules/academics/dto/create-academic.dto';
import { InitializeAcademicDto } from '@/modules/academics/dto/initialize-academic.dto';
import { ApplicantSubjectMark } from '@/modules/academics/entities/applicant-subject-mark.entity';
import { UploadUgApplicantAcademicDto } from '@/modules/academics/dto/upload-academic.dto';
import { AcademicLookupService } from '@/modules/academics/services/academic-lookup.service';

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
      where: { applicationId, levelType: AcademicLevel.HIGHER_SECONDARY },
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
    manager: EntityManager,
  ) {
    const registerNumber = dto.registerNumber.trim();
    if (!registerNumber)
      throw new BadRequestException('Register number is required');
    const existing = await manager.findOneBy(ApplicantAcademic, {
      applicationId,
      levelType: AcademicLevel.HIGHER_SECONDARY,
    });
    if (existing && existing.registerNumber !== registerNumber)
      throw new ConflictException('A qualifying record already exists');
    // Do not insert a partial transcript with missing non-null fields.
    return (
      existing ?? {
        applicationId,
        registerNumber,
        levelType: AcademicLevel.HIGHER_SECONDARY,
      }
    );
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
    manager: EntityManager,
  ): Promise<ApplicantAcademic> {
    const passed = dto.isSayExamination
      ? dto.hasPassedSay
      : dto.hasPassedQualifyingExam;
    if (passed !== true)
      throw new BadRequestException(
        'Confirm that you passed the qualifying examination',
      );
    this.validateQualifyingExamination(dto);
    if (!dto.subjectMarks || dto.subjectMarks.length === 0) {
      throw new BadRequestException('At least one subject mark is required.');
    }

    // Validate everything and get server-derived mark totals + enriched mark rows
    const {
      totalMaxMark,
      totalObtainedMark,
      percentage,
      enrichedMarks,
      normalizedEnglishMark,
    } = await this.validateAndCalculateAcademicMarks(dto);

    // 1. Save the academic summary row
    const existingAcademic = await manager.findOne(ApplicantAcademic, {
      where: { applicationId, levelType: AcademicLevel.HIGHER_SECONDARY },
    });
    if (existingAcademic) {
      throw new ConflictException('Academic details already submitted.');
    }

    const newAcademic = manager.create(ApplicantAcademic, {
      applicationId,
      levelType: AcademicLevel.HIGHER_SECONDARY,
      typeOfExamination: dto.typeOfExamination,
      isSayExamination: dto.isSayExamination ?? false,
      registerNumber: dto.registerNumber.trim(),
      passingMonthYear: dto.passingMonthYear,
      streamId: dto.streamId,
      boardId: dto.boardId,
      numberOfAppearance: dto.numberOfAppearance,
      markOrGrade: dto.markOrGrade,
      isArabic: dto.isArabic ?? false,
      totalMaxMark,
      totalObtainedMark,
      percentage,
      normalizedEnglishMark,
    });

    const savedAcademic = await manager.save(ApplicantAcademic, newAcademic);

    // 2. Save subject marks with correct sectionSubjectId
    const markEntities = enrichedMarks.map((m) =>
      manager.create(ApplicantSubjectMark, {
        academicSummaryId: savedAcademic.id,
        sectionSubjectId: m.sectionSubjectId,
        obtainedMarks: m.obtainedMarks,
        maxMarks: m.maxMarks, // server-derived from SectionSubject.totalMark
      }),
    );

    await manager.save(ApplicantSubjectMark, markEntities);

    return savedAcademic;
  }

  validateQualifyingExamination(
    record: Pick<
      UploadUgApplicantAcademicDto,
      | 'registerNumber'
      | 'passingMonthYear'
      | 'numberOfAppearance'
      | 'isSayExamination'
      | 'markOrGrade'
    >,
  ) {
    if (!record.registerNumber?.trim() || record.registerNumber.length > 50)
      throw new BadRequestException('Enter a valid register number');
    if (!isValidPassingMonth(record.passingMonthYear))
      throw new BadRequestException(
        'Enter a passing month in MM/YYYY format, no later than this month',
      );
    if (
      !Number.isInteger(record.numberOfAppearance) ||
      record.numberOfAppearance < (record.isSayExamination ? 2 : 1)
    )
      throw new BadRequestException(
        'Enter the number of attempts taken to pass',
      );
    if (record.markOrGrade !== MarkGradeType.MARK)
      throw new BadRequestException('Convert grades to marks and select MARK');
  }

  async validateAndCalculateAcademicMarks(
    dto: Pick<
      UploadUgApplicantAcademicDto,
      | 'boardId'
      | 'streamId'
      | 'subjectMarks'
      | 'totalMaxMark'
      | 'totalObtainedMark'
    >,
  ): Promise<{
    totalMaxMark: number;
    totalObtainedMark: number;
    percentage: number;
    normalizedEnglishMark?: number | null;
    enrichedMarks: Array<{
      sectionSubjectId: number;
      obtainedMarks: number;
      maxMarks: number;
    }>;
  }> {
    if (
      !Number.isInteger(dto.boardId) ||
      dto.boardId < 1 ||
      !Number.isInteger(dto.streamId) ||
      dto.streamId < 1
    )
      throw new BadRequestException('Select a valid board and stream');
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

    const dbSectionSubjects = boardSections
      .flatMap((s) => s.sectionSubjects)
      .filter((x) => uniqueIds.has(x.id));

    if (dbSectionSubjects.length !== uniqueIds.size) {
      throw new BadRequestException(
        'Invalid subject for this board and stream',
      );
    }

    const seen = new Set<string>();

    let normalizedEnglishMark: number | null = null;

    for (const section of boardSections) {
      const selected = section.sectionSubjects.filter((x) =>
        uniqueIds.has(x.id),
      );

      if (
        !selected.length &&
        !section.isRequired &&
        !section.sectionSubjects.some((slot) => slot.isCompulsory)
      )
        continue;

      if (
        selected.length < Math.max(1, section.minSubject) ||
        selected.length > section.maxSubject ||
        section.sectionSubjects.some(
          (x) => x.isCompulsory && !uniqueIds.has(x.id),
        )
      ) {
        throw new BadRequestException(
          'Invalid selection for ' + section.section.sectionName,
        );
      }

      for (const slot of selected) {
        const code = slot.subject.equivalentCode ?? slot.subject.subjectCode;
        const key =
          slot.subject.isLanguage && code !== 'ENG'
            ? code + ':' + isElectiveSection(section.section.code)
            : code;

        if (seen.has(key)) {
          throw new BadRequestException('Repeated subject ' + code);
        }

        seen.add(key);
        if (code === 'ENG') {
          const englishSubject = dto.subjectMarks.find(
            (subjectMark) => subjectMark.sectionSubjectId === slot.id,
          );

          if (englishSubject && slot.totalMark > 0) {
            normalizedEnglishMark = Number(
              ((englishSubject.obtainedMarks * 200) / slot.totalMark).toFixed(
                10,
              ),
            );
          }
        }
      }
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
      if (markDto.maxMarks != null && markDto.maxMarks !== ss.totalMark)
        throw new BadRequestException('Maximum marks changed. Reload subjects');
      const subjectName =
        ss.subject?.subjectName ?? `SectionSubject ID ${ss.id}`;

      // Obtained marks must not exceed what DB says is the max for this subject
      if (
        !Number.isFinite(markDto.obtainedMarks) ||
        markDto.obtainedMarks < 0 ||
        markDto.obtainedMarks > ss.totalMark
      ) {
        throw new BadRequestException(
          `Obtained marks (${markDto.obtainedMarks}) for '${subjectName}' exceed ` +
            `allowed maximum (${ss.totalMark}).`,
        );
      }

      if (ss.includeInQualifyingTotal) derivedTotalMaxMark += ss.totalMark;

      enrichedMarks.push({
        sectionSubjectId: ss.id,
        obtainedMarks: markDto.obtainedMarks,
        maxMarks: ss.totalMark, // always use server value
      });
    }

    if (derivedTotalMaxMark <= 0 || derivedTotalMaxMark !== board.maxMarks)
      throw new BadRequestException(
        'Invalid qualifying maximum for ' + board.name,
      );

    const qualifyingSubjects = dbSectionSubjects.filter(
      (subject) => subject.includeInQualifyingTotal,
    );
    if (qualifyingSubjects.length !== board.totalSubjects)
      throw new BadRequestException(
        'Expected ' +
          board.totalSubjects +
          ' qualifying subjects for ' +
          board.name,
      );

    if (board.code === 'CISCE' || board.code === 'VHSE') {
      const qualifyingSections = boardSections.flatMap((section) =>
        section.sectionSubjects
          .filter(
            (slot) => uniqueIds.has(slot.id) && slot.includeInQualifyingTotal,
          )
          .map((slot) => ({
            code: section.section.code,
            subject: slot.subject.equivalentCode ?? slot.subject.subjectCode,
            maximum: slot.totalMark,
          })),
      );
      const electives = qualifyingSections.filter((section) =>
        isElectiveSection(section.code),
      );
      if (electives.length !== 3)
        throw new BadRequestException('Select three electives per application');

      if (
        board.code === 'VHSE' &&
        (qualifyingSections.length !== 6 ||
          !qualifyingSections.some(
            (section) =>
              section.subject === 'ENG' &&
              ['PART_1', 'ENGLISH'].includes(section.code),
          ) ||
          !qualifyingSections.some(
            (section) => section.code === 'ENTREPRENEURSHIP',
          ) ||
          !qualifyingSections.some(
            (section) =>
              section.code === 'VOCATIONAL_THEORY' && section.maximum === 200,
          ))
      )
        throw new BadRequestException(
          'VHSE requires English, Entrepreneurship, Vocational Theory out of 200 and three optionals',
        );
    }

    // 7. Cross-validate frontend totalObtainedMark against sum of individual marks
    const derivedObtainedMark = enrichedMarks.reduce(
      (sum, m) =>
        sum +
        (sectionSubjectMap.get(m.sectionSubjectId)!.includeInQualifyingTotal
          ? m.obtainedMarks
          : 0),
      0,
    );

    if (dto.totalObtainedMark !== Number(derivedObtainedMark.toFixed(2))) {
      throw new BadRequestException(
        `Total obtained marks (${dto.totalObtainedMark}) does not match the sum of ` +
          `individual subject marks (${derivedObtainedMark}). Please re-check your entries.`,
      );
    }

    if (dto.totalMaxMark !== derivedTotalMaxMark) {
      throw new BadRequestException(
        `Total Max marks (${dto.totalMaxMark}) does not match the sum of ` +
          `individual subject marks (${derivedTotalMaxMark}). Please re-check your entries.`,
      );
    }

    if (derivedObtainedMark <= 0)
      throw new BadRequestException(
        'A passing result cannot have zero total marks',
      );
    if (derivedObtainedMark > derivedTotalMaxMark) {
      throw new BadRequestException(
        `Total obtained marks (${derivedObtainedMark}) cannot exceed total maximum marks (${derivedTotalMaxMark}).`,
      );
    }

    if (!derivedTotalMaxMark)
      throw new BadRequestException('Missing qualifying subjects');
    // 9. Calculate percentage
    const percentage =
      derivedTotalMaxMark > 0
        ? parseFloat(
            ((derivedObtainedMark / derivedTotalMaxMark) * 100).toFixed(2),
          )
        : 0;

    return {
      normalizedEnglishMark,
      totalMaxMark: derivedTotalMaxMark,
      totalObtainedMark: derivedObtainedMark,
      percentage,
      enrichedMarks,
    };
  }
}
