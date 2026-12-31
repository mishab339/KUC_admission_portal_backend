import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { Admission } from '@/modules/admission/entities/admission.entity';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { Allotment } from '../entities/allotment.gemini.entity';
import { RoundStatus, RoundType } from '../entities/allotment-round.entity';

@Injectable()
export class CollegeAllotmentService {
  constructor(private readonly dataSource: DataSource) {}

  private publishedSeats(manager: EntityManager, userId: string, collegeId: string) {
    if (!userId || !collegeId) throw new ForbiddenException('College account required');
    return manager.createQueryBuilder(Allotment, 'seat')
      .innerJoin('seat.round', 'allocationRound')
      .innerJoin('seat.collegeCourse', 'offering')
      .innerJoin('offering.college', 'college')
      .innerJoin('offering.course', 'course')
      .innerJoin('seat.application', 'application')
      .where('college.id = :collegeId AND college.userId = :userId AND college.isActive = true', { collegeId, userId })
      .andWhere('course.courseType = :ug AND course.isActive = true AND offering.isActive = true', { ug: CourseType.UG })
      .andWhere("application.applicationType IN ('0','UG')")
      .andWhere('seat.isTrial = false AND allocationRound.roundType <> :trial', { trial: RoundType.TRIAL })
      .andWhere('allocationRound.status IN (:...published)', {
        published: [RoundStatus.ALLOTMENT_PUBLISHED, RoundStatus.REPORTING_OPEN,
          RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED],
      });
  }

  rounds(userId: string, collegeId: string) {
    return this.publishedSeats(this.dataSource.manager, userId, collegeId)
      .select('allocationRound.id', 'id')
      .addSelect('allocationRound.roundNumber', 'roundNumber')
      .addSelect('allocationRound.roundType', 'roundType')
      .addSelect('allocationRound.status', 'status')
      .addSelect('allocationRound.reportingStartDate', 'reportingStartDate')
      .addSelect('allocationRound.reportingEndDate', 'reportingEndDate')
      .distinct(true)
      .orderBy('allocationRound.roundNumber', 'DESC')
      .getRawMany();
  }

  students(userId: string, collegeId: string, roundId: string, collegeCourseId: string, page: number, search: string) {
    if (!Number.isInteger(page) || page < 1 || page > 1000000 || typeof search !== 'string' || search.length > 120) {
      throw new BadRequestException('Invalid allotment filters');
    }
    const pageSize = 10;
    return this.dataSource.transaction('REPEATABLE READ', async manager => {
      const query = this.publishedSeats(manager, userId, collegeId)
        .andWhere('seat.roundId = :roundId AND seat.collegeCourseId = :collegeCourseId', { roundId, collegeCourseId });
      if (search.trim()) {
        query.andWhere('LOCATE(:search, application.applicationNumber) > 0', { search: search.trim() });
      }
      const total = await query.getCount();
      const data = await query
        .leftJoin('application.applicantProfile', 'profile')
        .leftJoin('application.user', 'account')
        .leftJoin(Admission, 'admission', 'admission.allotmentId = seat.id AND admission.applicationId = application.id AND admission.collegeCourseId = offering.id')
        .select('seat.id', 'id')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .addSelect("COALESCE(NULLIF(profile.fullName, ''), account.name)", 'studentName')
        .addSelect('seat.indexMark', 'indexMark')
        .addSelect('seat.allottedQuota', 'quota')
        .addSelect('seat.allottedPreferenceNumber', 'preference')
        .addSelect('seat.status', 'status')
        .addSelect('seat.collegeVerifiedAt', 'verifiedAt')
        .addSelect('admission.admissionType', 'admissionType')
        .addSelect('admission.status', 'admissionStatus')
        .orderBy('seat.generalRank', 'ASC')
        .addOrderBy('seat.id', 'ASC')
        .limit(pageSize).offset((page - 1) * pageSize)
        .getRawMany();
      return { data, total, pageSize, totalPages: Math.ceil(total / pageSize) };
    });
  }
}
