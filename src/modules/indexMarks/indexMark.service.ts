import { DataSource, Repository } from 'typeorm';
import { IndexRuleService } from '../rules/services/course-index.service';
import { ApplicantIndexMark } from './entities/indexMark.entity';
import { ApplicantOption } from '../applications/entities/applicant-options.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { StudentAcademicProfileDto } from '../rules/dto/academic-upload.dto';
import { EligibilityService } from '../applications/services/eligibility.service';
import { NotFoundException } from '@nestjs/common';

export class IndexMarkService {
  constructor(
    private readonly indexRuleService: IndexRuleService,
    @InjectRepository(ApplicantOption)
    private readonly optionRepo: Repository<ApplicantOption>,

    private readonly eligibilityService: EligibilityService,
    private readonly dataSource: DataSource,
  ) {}

  async calculateAndSaveIndexMark(
    applicationId: string,
  ): Promise<ApplicantIndexMark[]> {
    const savedOptions = await this.dataSource
      .getRepository(ApplicantOption)
      .find({
        where: { applicationId, isActive: true },
        relations: [
          'collegeCourse',
          'collegeCourse.college',
          'collegeCourse.course',
        ],
        order: { priorityNumber: 'ASC' },
      });

    const academicProfile: StudentAcademicProfileDto =
      await this.eligibilityService.getApplicantEligibilityProfile(
        applicationId,
      );

    if (!savedOptions || savedOptions.length === 0) {
      throw new NotFoundException(
        `No active options found for application ID: ${applicationId}`,
      );
    }

    const indexMarkEntities: Partial<ApplicantIndexMark>[] = [];

    for (const option of savedOptions) {
      const collegeCourse = option.collegeCourse;
      const course = collegeCourse?.course;
      const college = collegeCourse?.college;

      if (!course || !college) {
        continue; // Skip malformed option records
      }

      const isSameDistrictCollege =
        academicProfile.district?.toLocaleLowerCase() ===
        college.district?.toLocaleLowerCase();
      const calculatedIndexMark = this.indexRuleService.calculateIndexMark(
        academicProfile,
        course,
        isSameDistrictCollege,
      );

      indexMarkEntities.push({
        applicationId,
        collegeCourseId: collegeCourse.id,
        relevantSubjectMarks: calculatedIndexMark.relevantSubjectMarks,
        maxRelevantMarks: calculatedIndexMark.maxRelevantMarks,
        totalMarksObtained: academicProfile.totalMarksObtained,
        normalizedScore: calculatedIndexMark.normalizedScore,
        bonusNccNss: calculatedIndexMark.bonusNccNss,
        bonusSports: 0.0,
        bonusExService: calculatedIndexMark.bonusExService,
        totalBonus: calculatedIndexMark.totalBonus,
        penaltyGapYear: 0.0,
        penaltyAttempts: calculatedIndexMark.penaltyAttempts,
        finalIndexMark: calculatedIndexMark.finalIndexMark,
        calculationFormulaId: course.courseCode,
        isEligible: true,
        ineligibilityReason: null,
      });
    }

    return await this.dataSource.transaction(async (entityManager) => {
      await entityManager.delete(ApplicantIndexMark, { applicationId });

      // Create new entities
      const entitiesToSave = entityManager.create(
        ApplicantIndexMark,
        indexMarkEntities,
      );
      return await entityManager.save(ApplicantIndexMark, entitiesToSave);
    });
  }

  async getStudentOptionWithIndexMark(applicationId: string) {
    return await this.optionRepo
      .createQueryBuilder('opt')
      .innerJoinAndSelect('opt.collegeCourse', 'cc')
      .innerJoinAndSelect('cc.college', 'college')
      .innerJoinAndSelect('cc.course', 'course')
      .leftJoinAndMapOne(
        'opt.indexMark',
        'applicant_index_mark',
        'idx',
        'idx.application_id = opt.application_id AND idx.college_course_id = opt.college_course_id',
      )
      .where('opt.application_id = :applicationId', { applicationId })
      .andWhere('opt.is_active = :isActive', { isActive: true })
      .orderBy('opt.priority_number', 'ASC')
      .getMany();
  }
}
