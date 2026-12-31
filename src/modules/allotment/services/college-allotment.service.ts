import { DefectMemo, DefectMemoStatus } from '@/modules/official-documents/entities/defect-memo.entity';
import { documentReviewWindow } from '@/modules/admission/services/reporting-window';
import { admissionsAreClosed } from '@/modules/admission/services/admission-closure';
import { admissionReminders, loadApplicationDocuments } from '@/modules/applications/services/application-checklist';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, EntityManager, Not } from 'typeorm';
import { Admission, AdmissionStatus, AdmissionType } from '@/modules/admission/entities/admission.entity';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { Allotment, AllotmentQuotaType, AllotmentStatus } from '../entities/allotment.gemini.entity';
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

  profile(userId: string, collegeId: string, allotmentId: string) {
    return this.dataSource.transaction('REPEATABLE READ', async manager => {
      const seat = await this.publishedSeats(manager, userId, collegeId)
        .andWhere('seat.id = :allotmentId', { allotmentId })
        .select('seat.applicationId', 'applicationId')
        .addSelect('seat.roundId', 'roundId')
        .addSelect('seat.allottedQuota', 'quota')
        .addSelect('seat.status', 'status')
        .addSelect('seat.collegeVerifiedAt', 'verifiedAt')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .getRawOne<{ applicationId: string; applicationNumber: string; roundId: string; quota: AllotmentQuotaType; status: string; verifiedAt: Date | null }>();
      if (!seat) throw new NotFoundException('Allotted applicant unavailable');

      const admissionsClosed = await admissionsAreClosed(manager);
      const reviewWindow = admissionsClosed
        ? { blockedReason: 'Admissions are closed.', endsAt: null }
        : seat.status !== AllotmentStatus.ALLOTTED
          ? { blockedReason: 'This seat is no longer awaiting admission.', endsAt: null }
          : await documentReviewWindow(manager, seat.roundId, seat.quota);
      const unresolved = await manager.find(DefectMemo, {
        where: { applicationId: seat.applicationId, status: Not(DefectMemoStatus.VERIFIED_CLEARED) },
        select: { allotmentId: true, snapshotData: true },
      });
      const memoDocumentCodes = unresolved
        .filter(memo => memo.allotmentId === allotmentId)
        .map(memo => memo.snapshotData?.documentCode)
        .filter((code): code is string => typeof code === 'string');

      const { profile, academic, reservation, category, checklist, uploads } =
        await loadApplicationDocuments(manager, seat.applicationId);
      return {
        applicationNumber: seat.applicationNumber,
        applicationId: seat.applicationId, roundId: seat.roundId, status: seat.status, verifiedAt: seat.verifiedAt,
        admissionsClosed,
        documentReview: {
          ...reviewWindow,
          hasUnresolvedMemo: unresolved.length > 0,
          memoDocumentCodes,
        },
        boardCode: academic?.educationBoard?.code,
        personal: profile ? {
          name: profile.fullName,
          dateOfBirth: profile.dateOfBirth,
          gender: profile.gender,
          guardian: profile.guardianName,
          mobile: profile.mobileNumber,
          email: profile.email,
          isKeralite: profile.isKeralite,
          district: profile.district?.districtName,
          state: profile.state?.stateName,
        } : null,
        academic: academic ? {
          board: academic.educationBoard?.name,
          stream: academic.academicStream?.streamName,
          registerNumber: academic.registerNumber,
          passed: academic.passingMonthYear,
          appearances: academic.numberOfAppearance,
          obtained: academic.totalObtainedMark,
          maximum: academic.totalMaxMark,
          subjects: academic.subjectMarks.map(mark => ({
            id: mark.sectionSubjectId,
            name: mark.sectionSubject?.subject?.subjectName,
            obtained: mark.obtainedMarks,
            maximum: mark.maxMarks,
          })),
        } : null,
        claims: reservation ? {
          claimedCategory: reservation.category?.code,
          eligibleCategory: category,
          rejected: reservation.isCategoryClaimRejected,
          community: reservation.isEligibleForCommunityReservation,
          oec: reservation.isOec,
          ews: reservation.isEws,
          pwbd: reservation.isPwbd,
          sports: reservation.isSportsQuota,
          nomination: reservation.nominee?.name ??
            (reservation.nomineeTypeId || reservation.legacyNomineeTypeId != null ? 'Claimed' : null),
          ncc: reservation.hasNcc,
          nccType: reservation.nccCertificateType,
          nss: reservation.hasNss,
          spc: reservation.hasSpc,
          scouts: reservation.hasScouts,
          award: reservation.hasRajyamudraOrNanmamudra,
          exServiceDependent: reservation.isExServiceDependent,
        } : null,
        checklist,
        uploads,
        reminders: admissionReminders,
      };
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

  students(userId: string, collegeId: string, roundId: string, collegeCourseId: string, page: number, search: string, stage = '') {
    if (!Number.isInteger(page) || page < 1 || page > 1000000 || typeof search !== 'string' || search.length > 120) {
      throw new BadRequestException('Invalid allotment filters');
    }
    const pageSize = 10;
    return this.dataSource.transaction('REPEATABLE READ', async manager => {
      const query = this.publishedSeats(manager, userId, collegeId)
        .leftJoin(Admission, 'admission', 'admission.allotmentId = seat.id AND admission.applicationId = application.id AND admission.collegeCourseId = offering.id')
        .andWhere('seat.roundId = :roundId AND seat.collegeCourseId = :collegeCourseId', { roundId, collegeCourseId });
      if (search.trim()) {
        query.andWhere('LOCATE(:search, application.applicationNumber) > 0', { search: search.trim() });
      }
      const unresolvedMemo = query.subQuery().select('1').from(DefectMemo, 'memo')
        .where('memo.applicationId = application.id')
        .andWhere('memo.status <> :cleared').getQuery();
      query.setParameter('cleared', DefectMemoStatus.VERIFIED_CLEARED);
      if (stage === 'temporary' || stage === 'permanent') {
        query.andWhere('admission.status = :active AND admission.admissionType = :type', {
          active: AdmissionStatus.ACTIVE,
          type: stage === 'temporary' ? AdmissionType.TEMPORARY : AdmissionType.PERMANENT,
        });
      } else if (stage === 'verification' || stage === 'decision' || stage === 'defect') {
        query.andWhere('seat.status = :waiting', { waiting: AllotmentStatus.ALLOTTED });
        if (stage === 'defect') query.andWhere('EXISTS ' + unresolvedMemo);
        else {
          query.andWhere('NOT EXISTS ' + unresolvedMemo);
          query.andWhere(stage === 'decision' ? 'seat.collegeVerifiedAt IS NOT NULL' : 'seat.collegeVerifiedAt IS NULL');
        }
      } else if (stage !== '') throw new BadRequestException('Invalid admission stage');
      const total = await query.getCount();
      const data = await query
        .leftJoin('application.applicantProfile', 'profile')
        .leftJoin('application.user', 'account')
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
        .addSelect('admission.admissionNumber', 'admissionNumber')
        .addSelect('admission.admissionDate', 'admissionDate')
        .addSelect('admission.permanentAdmissionDate', 'permanentAdmissionDate')
        .addSelect('CASE WHEN EXISTS ' + unresolvedMemo + ' THEN 1 ELSE 0 END', 'hasDefect')
        .orderBy('seat.generalRank', 'ASC')
        .addOrderBy('seat.id', 'ASC')
        .limit(pageSize).offset((page - 1) * pageSize)
        .getRawMany();
      return { data, total, pageSize, admissionsClosed: await admissionsAreClosed(manager), totalPages: Math.ceil(total / pageSize) };
    });
  }
}
