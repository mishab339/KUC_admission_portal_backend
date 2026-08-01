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

@Injectable()
export class AcademicService {
  constructor(
    @InjectRepository(ApplicantAcademic)
    private readonly academicRepo: Repository<ApplicantAcademic>,
    @InjectRepository(ApplicantSubjectMark)
    private readonly subjectMarkRepo: Repository<ApplicantSubjectMark>,
    private readonly dataSource: DataSource,
  ) {}

  async createAcademic(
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
      throw new ConflictException('Already initialized');
    }

    const newAcademic = await entityManager.create({ ...dto, applicationId });

    await entityManager.save(newAcademic);

    return newAcademic;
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
      this.calculateTotalMarks(dto.subjectMarks);

      console.log(dto,totalMaxMark);
    const savedSummary = await this.createAcademic(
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
  private calculateTotalMarks(
    subjectMarks: UploadUgApplicantAcademicDto['subjectMarks'],
  ) {
    let totalMaxMark = 0;
    let totalObtainedMark = 0;

    for (const mark of subjectMarks) {
      totalMaxMark += mark.maxMarks;
      totalObtainedMark += mark.obtainedMarks + (mark.graceMark || 0);
    }

    const percentage =
      totalMaxMark > 0
        ? parseFloat(((totalObtainedMark / totalMaxMark) * 100).toFixed(2))
        : 0;

    return { totalMaxMark, totalObtainedMark, percentage };
  }
}
