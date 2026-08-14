import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DataSource,
  EntityManager,
  FindOptionsWhere,
  Like,
  Repository,
} from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import {
  AcademicLevel,
  ApplicantAcademic,
} from '../entities/applicant-academic.entity';
import { CreateApplicantAcademicDto } from '../dto/create-academic.dto';
import { InitializeAcademicDto } from '../dto/initialize-academic.dto';
import { ApplicantSubjectMark } from '../entities/applicant-subject-mark.entity';
import { UploadUgApplicantAcademicDto } from '../dto/upload-academic.dto';
import { AcademicLookupService } from './academic-lookup.service';
import { SectionSubject } from '../entities/plusTwo/section-subject.entity';
import { Subject } from '../entities/plusTwo/academic-subject.entity';
import { BoardSection } from '../entities/plusTwo/board-section.entity';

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
    const entityManager =
      manager?.getRepository(ApplicantAcademic) ?? this.academicRepo;

    const academic = await entityManager.findOne({
      where: { applicationId, registerNumber: dto.registerNumber },
    });

    if (academic) {
      throw new ConflictException('Already submitted');
    }

    const newAcademic = await entityManager.create({ ...dto, applicationId });

    await entityManager.save(newAcademic);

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

    const { totalMaxMark, totalObtainedMark, percentage } =
      await this.ValidateAndCalculateAcademicMarks(dto);

    const savedSummary = await this.create(
      applicationId,
      {
        levelType: AcademicLevel.HIGHER_SECONDARY,
        typeOfExamination: dto.typeOfExamination,
        registerNumber: dto.registerNumber,
        passingMonthYear: dto.passingMonthYear,
        streamId: Number(dto.streamId),
        boardId: Number(dto.boardId),
        numberOfAppearance: dto.numberOfAppearance,
        markOrGrade: dto.markOrGrade,
        isArabic: dto.isArabic ?? false,
        totalMaxMark,
        totalObtainedMark,
        percentage,
        subjectMarks: dto.subjectMarks,
      },
      manager,
    );
    return savedSummary;
  }

  //===============================================================
  //                        PRIVATE METHODS
  //===============================================================

  private async ValidateAndCalculateAcademicMarks(
    dto: UploadUgApplicantAcademicDto,
  ) {
    // 1. Fetch & validate Education Board existence
    const board = await this.academicLookUpService.findBoardById(dto.boardId);
    if (!board) {
      throw new NotFoundException(
        `Selected education board ID ${dto.boardId} was not found or is inactive.`,
      );
    }

    // 2. Cross-check frontend total max mark with board ceiling rules
    if (board.maxMarks && dto.totalMaxMark > board.maxMarks) {
      throw new BadRequestException(
        `Total maximum marks (${dto.totalMaxMark}) cannot exceed maximum limit allowed for ${board.name} (${board.maxMarks}).`,
      );
    }

    // 3. Ensure frontend obtained mark does not exceed frontend total max mark
    if (dto.totalObtainedMark > dto.totalMaxMark) {
      throw new BadRequestException(
        `Total obtained marks (${dto.totalObtainedMark}) cannot exceed total maximum marks (${dto.totalMaxMark}).`,
      );
    }

    const boardSections: BoardSection[] =
      await this.academicLookUpService.getBoardSections(dto.boardId);

    if (!boardSections || boardSections.length === 0) {
      throw new BadRequestException(
        `No section configurations found for Board ID ${dto.boardId} and Stream ID ${dto.streamId}.`,
      );
    }

    const submittedIds = dto.subjectMarks.map((s) => s.subjectId);
    const uniqueSubmittedIds = new Set(submittedIds);

    if (uniqueSubmittedIds.size !== submittedIds.length) {
      throw new BadRequestException(
        'Duplicate subjects submitted in subjectMarks list.',
      );
    }

    // Map BoardSection ID -> Entity
    const validBoardSectionIds = new Set(boardSections.map((sec) => sec.id));

    const dbSectionSubjects: SectionSubject[] =
      await this.academicLookUpService.getSectionSubjectsBySubjectIds(
        Array.from(uniqueSubmittedIds),
        Array.from(validBoardSectionIds),
      );

    if (dbSectionSubjects.length !== uniqueSubmittedIds.size) {
      throw new BadRequestException(
        'One or more submitted subject IDs are invalid or do not exist.',
      );
    }

    // Map SectionSubject ID -> Entity for quick runtime access
    const dbSubjectMap = new Map<number, SectionSubject>(
      dbSectionSubjects.map((item) => [item.subjectId, item]),
    );

    // 5. Group submitted counts per BoardSection and verify section membership
    const sectionSubmissionCounts = new Map<number, number>();

    for (const mapping of dbSectionSubjects) {
      // Validate that the subject belongs to a section configured for this Board/Stream
      if (!validBoardSectionIds.has(mapping.boardSectionId)) {
        throw new BadRequestException(
          `Subject '${
            mapping.subject?.subjectName ?? mapping.subjectId
          }' does not belong to any allowed section for this Board/Stream configuration.`,
        );
      }
      const currentCount =
        sectionSubmissionCounts.get(mapping.boardSectionId) || 0;
      sectionSubmissionCounts.set(mapping.boardSectionId, currentCount + 1);
    }

    // 6. Validate min/max subject constraints against BoardSection rules
    for (const boardSection of boardSections) {
      const submittedCount = sectionSubmissionCounts.get(boardSection.id) || 0;
      const sectionName =
        boardSection.section?.sectionName || `Section ID ${boardSection.id}`;

      if (boardSection.isRequired && submittedCount < boardSection.minSubject) {
        throw new BadRequestException(
          `Section '${sectionName}' requires at least ${boardSection.minSubject} subject(s), but ${submittedCount} were provided.`,
        );
      }

      if (submittedCount > boardSection.maxSubject) {
        throw new BadRequestException(
          `Section '${sectionName}' allows a maximum of ${boardSection.maxSubject} subject(s), but ${submittedCount} were provided.`,
        );
      }
    }

    // 7. Marks calculation and per-subject thresholds validation

    for (const markDto of dto.subjectMarks) {
      const dbMapping = dbSubjectMap.get(markDto.subjectId)!;
      const subjectName =
        dbMapping.subject?.subjectName || `Subject ID ${dbMapping.subjectId}`;

      // Max mark comparison against DB configured total_mark
      if (markDto.maxMarks !== dbMapping.totalMark) {
        throw new BadRequestException(
          `Maximum marks for subject '${subjectName}' must be ${dbMapping.totalMark}, but received ${markDto.maxMarks}.`,
        );
      }
      // Obtained mark ceiling check
      if (markDto.obtainedMarks > dbMapping.totalMark) {
        throw new BadRequestException(
          `Obtained marks (${markDto.obtainedMarks}) for subject '${subjectName}' exceed allowed maximum (${dbMapping.totalMark}).`,
        );
      }
    }

    // 9. Percentage calculation
    const percentage =
      dto.totalMaxMark > 0
        ? parseFloat(
            ((dto.totalObtainedMark / dto.totalMaxMark) * 100).toFixed(2),
          )
        : 0;

    return {
      totalMaxMark: dto.totalMaxMark,
      totalObtainedMark: dto.totalObtainedMark,
      percentage,
      dbSectionSubjects,
    };
  }
}
