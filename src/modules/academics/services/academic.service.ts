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
        boardStream: { board: true },
        subjectMarks: { sectionSubject: { subject: true } },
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
        boardStreamId: Number(dto.boardStreamId),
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
    const board = await this.academicLookUpService.findBoardById(dto.boardId);

    if (!board) {
      throw new NotFoundException(
        'Selected education board not found or inactive.',
      );
    }

    const sections = await this.academicLookUpService.getSections(
      dto.boardStreamId,
    );

    if (!sections.length) {
      throw new BadRequestException(
        `No sections configured for Board Stream ID ${dto.boardStreamId}.`,
      );
    }

    const submittedMappingsIds = dto.subjectMarks.map(
      (s) => s.sectionSubjectId,
    );

    const sectionSubjects =
      await this.academicLookUpService.getSectionAndSubjects(
        submittedMappingsIds,
      );

    if (sectionSubjects.length !== dto.subjectMarks.length) {
      throw new BadRequestException(
        'One or more submitted subject IDs are invalid or do not exist.',
      );
    }

    // Map submitted IDs to DB subject mapping entities
    const dbSubjectMap = new Map<number, SectionSubject>(
      sectionSubjects.map((item) => [item.id, item]),
    );

    // Group count of submitted subjects by sectionConfigId
    const sectionSubmissionCounts = new Map<number, number>();

    for (const item of sectionSubjects) {
      const sectionId = item.sectionId;
      const count = sectionSubmissionCounts.get(sectionId) || 0;
      sectionSubmissionCounts.set(sectionId, count + 1);
    }

    // -------------------------------------------------------------
    // VALIDATION 1: Verify Section Min/Max Subject Requirements
    // -------------------------------------------------------------
    for (const section of sections) {
      const submittedCount = sectionSubmissionCounts.get(section.id) || 0;

      // Check mandatory section requirements
      if (section.isRequired && submittedCount < section.minSubject) {
        throw new BadRequestException(
          `Section '${section.sectionName}' requires at least ${section.minSubject} subject(s), but ${submittedCount} was provided.`,
        );
      }

      // Check max subject limit for the section
      if (submittedCount > section.maxSubject) {
        throw new BadRequestException(
          `Section '${section.sectionName}' allows a maximum of ${section.maxSubject} subject(s), but ${submittedCount} were provided.`,
        );
      }
    }

    let totalMaxMark = 0;
    let totalObtainedMark = 0;

    for (const mark of dto.subjectMarks) {
      const dbSubjectMapping = dbSubjectMap.get(
        mark.sectionSubjectId,
      )!;
      const grace = mark.graceMark || 0;
      const totalSubjectObtained = mark.obtainedMarks + grace;

      if (mark.maxMarks !== dbSubjectMapping.totalMark) {
        throw new BadRequestException(
          `Maximum marks for subject '${dbSubjectMapping.subject.subjectName}' must be ${dbSubjectMapping.totalMark}, but received ${mark.maxMarks}.`,
        );
      }

      // Subject-level check against entity's `totalMark`
      if (totalSubjectObtained > dbSubjectMapping.totalMark) {
        throw new BadRequestException(
          `Obtained marks (${totalSubjectObtained}) for subject ID ${dbSubjectMapping.subjectId} exceed the allowed maximum (${dbSubjectMapping.totalMark}).`,
        );
      }

      totalMaxMark += dbSubjectMapping.totalMark;
      totalObtainedMark += totalSubjectObtained;
    }

    if (totalMaxMark !== board.maxMarks) {
      throw new BadRequestException(
        `Total maximum marks of selected subjects (${totalMaxMark}) must equal the total maximum marks allowed for ${board.name} (${board.maxMarks}).`,
      );
    }
    // Board-level max marks ceiling check
    if (totalObtainedMark > board.maxMarks) {
      throw new BadRequestException(
        `Total obtained marks (${totalObtainedMark}) exceed the maximum allowed limit (${board.maxMarks}) for board '${board.name}'.`,
      );
    }

    const percentage =
      totalMaxMark > 0
        ? parseFloat(((totalObtainedMark / totalMaxMark) * 100).toFixed(2))
        : 0;

    return { totalMaxMark, totalObtainedMark, percentage };
  }
}
