import { certificateDate } from '@/modules/official-documents/services/certificate-date';
import { AdmissionPayment } from '../entities/admission-payment.entity';
import {
  CollegeCertificateListDto,
  CollegeAdmittedListDto,
  CollegeTransferListDto,
  CollegeExitListDto,
} from '../dto/admission-report.dto';
import {
  TransferCertificate,
  TcStatus,
} from '@/modules/official-documents/entities/transfer-certificate.entity';
import {
  CourseConductCertificate,
  ConductCertificateStatus,
} from '@/modules/official-documents/entities/course-conduct-certificate.entity';
import { Gender } from '@/modules/applicant/enum/applicant.enum';
import { College } from '@/modules/colleges/entities/college.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';
import { AllotmentQuotaType } from '@/modules/allotment/entities/allotment.gemini.entity';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { AdmissionGrouping } from '../dto/admission-report.dto';
import {
  admissionsAreClosed,
  changeAdmissionClosure,
} from './admission-closure';
import { WithdrawalRequest } from '@/modules/admission/entities/withdrawal-request.entity';
import {
  Admission,
  AdmissionStatus,
  AdmissionType,
} from '../entities/admission.entity';
import {
  Injectable,
  ForbiddenException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, Not, SelectQueryBuilder } from 'typeorm';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import {
  AllotmentRound,
  RoundStatus,
  RoundType,
} from '@/modules/allotment/entities/allotment-round.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { QUOTA_COLUMN_PAIRS } from '@/modules/seat-matrix/services/seat-vacancy.service';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  AdmissionSummaryDto,
  AdmissionSummaryPageDto,
  StudentReportDto,
  AllotmentReportDto,
  WithdrawalReportDto,
  ReportScopeDto,
  ReportPageDto,
} from '../dto/admission-report.dto';

const publishedRoundStatuses = [
  RoundStatus.ALLOTMENT_PUBLISHED,
  RoundStatus.REPORTING_OPEN,
  RoundStatus.REPORTING_CLOSED,
  RoundStatus.COMPLETED,
];

export type ReportViewer = { id: string; role: UserRole };

@Injectable()
export class AdmissionReportService {
  constructor(private readonly dataSource: DataSource) {}

  private offerings(
    manager: EntityManager,
    viewer: ReportViewer,
    scope: ReportScopeDto,
  ) {
    if (
      !viewer?.id ||
      ![UserRole.COLLEGE, UserRole.ADMIN, UserRole.SECTION].includes(
        viewer.role,
      )
    )
      throw new ForbiddenException();
    const query = manager
      .createQueryBuilder(CollegeCourse, 'offering')
      .innerJoin('offering.college', 'college')
      .innerJoin('offering.course', 'course');
    if (viewer.role === UserRole.COLLEGE)
      query.andWhere('college.userId = :owner', { owner: viewer.id });
    if (scope.collegeId)
      query.andWhere('college.id = :collegeId', { collegeId: scope.collegeId });
    if (scope.courseId)
      query.andWhere('course.id = :courseId', { courseId: scope.courseId });
    return query;
  }

  private restrictCollegeRounds(
    query: SelectQueryBuilder<CollegeCourse>,
    viewer: ReportViewer,
  ) {
    if (viewer.role === UserRole.COLLEGE) {
      query.andWhere('allocationRound.status IN (:...published)', {
        published: publishedRoundStatuses,
      });
    }
    return query;
  }

  private currentSeats(
    manager: EntityManager,
    viewer: ReportViewer,
    scope: ReportScopeDto,
  ) {
    // Determine the latest seat across ALL colleges before applying the caller's scope.
    const latest = manager
      .createQueryBuilder(Allotment, 'history')
      .innerJoin('history.round', 'previousRound')
      .select('history.applicationId', 'applicationId')
      .addSelect('MAX(previousRound.roundNumber)', 'roundNumber')
      .where('history.isTrial = false AND previousRound.roundType <> :trial', {
        trial: RoundType.TRIAL,
      })
      .groupBy('history.applicationId');
    // An unpublished round must not displace the last published seat.
    if (viewer?.role === UserRole.COLLEGE) {
      latest.andWhere('previousRound.status IN (:...published)', {
        published: publishedRoundStatuses,
      });
    }
    const query = this.offerings(manager, viewer, scope)
      .innerJoin(
        Allotment,
        'seat',
        'seat.collegeCourseId = offering.id AND seat.isTrial = false',
      )
      .innerJoin(
        'seat.round',
        'allocationRound',
        'allocationRound.roundType <> :trial',
      )
      .innerJoin(
        '(' + latest.getQuery() + ')',
        'latestSeat',
        'latestSeat.applicationId = seat.applicationId AND latestSeat.roundNumber = allocationRound.roundNumber',
      )
      .setParameters(latest.getParameters())
      .innerJoin('seat.application', 'application')
      .leftJoin(
        WithdrawalRequest,
        'withdrawal',
        "withdrawal.allotmentId = seat.id AND withdrawal.status = 'PENDING'",
      )
      .andWhere("application.applicationType IN ('0','UG')");
    return this.restrictCollegeRounds(query, viewer);
  }

  private admissionRecords(
    manager: EntityManager,
    viewer: ReportViewer,
    scope: ReportScopeDto,
  ) {
    const query = this.offerings(manager, viewer, scope)
      .innerJoin(
        Admission,
        'enrolment',
        'enrolment.collegeCourseId = offering.id',
      )
      .innerJoin(
        'enrolment.application',
        'application',
        'application.userId = enrolment.userId',
      )
      .innerJoin(
        'enrolment.allotment',
        'seat',
        'seat.applicationId = application.id AND seat.collegeCourseId = offering.id',
      )
      .innerJoin('seat.round', 'allocationRound')
      .andWhere(
        'seat.isTrial = false AND allocationRound.roundType <> :trial',
        { trial: RoundType.TRIAL },
      )
      .andWhere("application.applicationType IN ('0','UG')")
      .andWhere('course.courseType = :courseType', {
        courseType: CourseType.UG,
      });
    return this.restrictCollegeRounds(query, viewer);
  }

  collegeCertificates(
    viewer: ReportViewer,
    collegeId: string,
    filters: CollegeCertificateListDto,
  ) {
    if (viewer?.role !== UserRole.COLLEGE || !collegeId)
      throw new ForbiddenException();
    const { page, collegeCourseId, search } = filters;
    const pageSize = 10;
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const quotas = [
        AllotmentQuotaType.MANAGEMENT,
        AllotmentQuotaType.COMMUNITY,
        AllotmentQuotaType.SPORTS,
      ];
      const query = this.admissionRecords(manager, viewer, { collegeId })
        .andWhere(
          filters.scope === 'quota'
            ? 'seat.allottedQuota IN (:...quotas)'
            : 'seat.allottedQuota NOT IN (:...quotas)',
          { quotas },
        );

      if (filters.pending) {
        const pending = query
          .subQuery()
          .select('1')
          .from(
            filters.pending === 'TC'
              ? TransferCertificate
              : CourseConductCertificate,
            'document',
          )
          .where('document.allotmentId = seat.id');
        if (filters.pending === 'TC') {
          pending
            .andWhere(
              'document.collegeId = college.id AND document.applicationId = application.id',
            )
            .andWhere(
              'document.isDuplicate = false AND document.status NOT IN (:...finished)',
              {
                finished: [TcStatus.ISSUED, TcStatus.REVOKED],
              },
            );
        } else {
          pending.andWhere('document.status = :requested', {
            requested: ConductCertificateStatus.REQUESTED,
          });
        }
        query.andWhere('EXISTS ' + pending.getQuery());
      }

      const programmes = await query
        .clone()
        .select('offering.id', 'id')
        .addSelect('course.courseName', 'name')
        .addSelect('offering.category', 'funding')
        .distinct(true)
        .orderBy('course.courseName', 'ASC')
        .addOrderBy('offering.category', 'ASC')
        .getRawMany();
      if (collegeCourseId)
        query.andWhere('offering.id = :collegeCourseId', { collegeCourseId });
      const name = "COALESCE(NULLIF(profile.fullName, ''), account.name)";
      query
        .leftJoin('application.applicantProfile', 'profile')
        .innerJoin('application.user', 'account');
      if (search?.trim()) {
        query.andWhere(
          '(LOCATE(:term, application.applicationNumber) > 0 OR LOCATE(:term, ' +
            name +
            ') > 0)',
          { term: search.trim() },
        );
      }
      const count = await query.clone().select('COUNT(*)', 'total').getRawOne();
      const items = await query
        .select('seat.id', 'allotmentId')
        .addSelect('application.id', 'applicationId')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .addSelect(name, 'studentName')
        .addSelect('course.courseName', 'course')
        .addSelect('seat.status', 'seatStatus')
        .addSelect('enrolment.status', 'admissionStatus')
        .addSelect('enrolment.admissionDate', 'admissionDate')
        .addSelect('seat.allottedQuota', 'quota')
        .orderBy('enrolment.createdAt', 'DESC')
        .addOrderBy('enrolment.id', 'DESC')
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      const total = Number(count.total);
      const result = {
        programmes,
        total,
        totalPages: Math.ceil(total / pageSize),
      };
      if (!items.length) return { ...result, items: [] };

      // Fetch certificate history after pagination so duplicate TCs never multiply admissions.
      const ids = items.map((item) => item.allotmentId);
      const transfers = await manager
        .createQueryBuilder(TransferCertificate, 'tc')
        .select([
          'tc.id',
          'tc.applicationId',
          'tc.allotmentId',
          'tc.status',
          'tc.tcNumber',
          'tc.issuedAt',
          'tc.isDuplicate',
          'tc.parentTcId',
          'tc.reason',
        ])
        .where('tc.collegeId = :collegeId AND tc.allotmentId IN (:...ids)', {
          collegeId,
          ids,
        })
        .orderBy('tc.createdAt', 'DESC')
        .getMany();
      const conduct = await manager
        .createQueryBuilder(CourseConductCertificate, 'cc')
        .select([
          'cc.id',
          'cc.allotmentId',
          'cc.status',
          'cc.certificateNumber',
          'cc.issuedAt',
        ])
        .where('cc.allotmentId IN (:...ids)', { ids })
        .orderBy('cc.createdAt', 'DESC')
        .getMany();
      return {
        ...result,
        items: items.map((item) => ({
          ...item,
          admissionDate: certificateDate(item.admissionDate),
          transfers: transfers.filter(
            (tc) =>
              tc.allotmentId === item.allotmentId &&
              tc.applicationId === item.applicationId,
          ),
          conduct: conduct.filter((cc) => cc.allotmentId === item.allotmentId),
        })),
      };
    });
  }

  collegeExits(
    viewer: ReportViewer,
    collegeId: string,
    filters: CollegeExitListDto,
  ) {
    if (viewer?.role !== UserRole.COLLEGE || !collegeId)
      throw new ForbiddenException();
    const { page, search, collegeCourseId, view } = filters;
    const pageSize = 10;
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const closed = await admissionsAreClosed(manager);
      const cancellations = view === 'ADMISSION_CANCELLED';
      const query = this.offerings(manager, viewer, { collegeId })
        .innerJoin(
          Allotment,
          'seat',
          'seat.collegeCourseId = offering.id AND seat.isTrial = false',
        )
        .innerJoin(
          'seat.round',
          'allocationRound',
          'allocationRound.roundType <> :trial',
          { trial: RoundType.TRIAL },
        )
        .innerJoin('seat.application', 'application')
        .leftJoin('application.applicantProfile', 'profile')
        .innerJoin('application.user', 'account')
        .andWhere("application.applicationType IN ('0','UG')")
        .andWhere('course.courseType = :ug', { ug: CourseType.UG });
      this.restrictCollegeRounds(query, viewer);
      if (cancellations) {
        query.andWhere('seat.status = :cancelled', {
          cancelled: AllotmentStatus.ADMISSION_CANCELLED,
        });
      } else {
        query.innerJoin(
          WithdrawalRequest,
          'request',
          'request.allotmentId = seat.id AND request.applicationId = application.id',
        );
        if (view !== 'ALL') query.andWhere('request.status = :view', { view });
      }
      if (collegeCourseId)
        query.andWhere('offering.id = :collegeCourseId', { collegeCourseId });
      const name = "COALESCE(NULLIF(profile.fullName, ''), account.name)";
      if (search?.trim()) {
        query.andWhere(
          '(LOCATE(:term, application.applicationNumber) > 0 OR LOCATE(:term, ' +
            name +
            ') > 0)',
          { term: search.trim() },
        );
      }
      const count = await query.clone().select('COUNT(*)', 'total').getRawOne();
      query
        .select('seat.id', 'allotmentId')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .addSelect(name, 'studentName')
        .addSelect('course.courseName', 'course')
        .addSelect('offering.category', 'funding')
        .addSelect('seat.status', 'seatStatus');
      if (cancellations) {
        query
          .addSelect(
            "JSON_UNQUOTE(JSON_EXTRACT(seat.admissionExit, '$.reason'))",
            'reason',
          )
          .addSelect(
            "JSON_UNQUOTE(JSON_EXTRACT(seat.admissionExit, '$.recordedAt'))",
            'reviewedAt',
          )
          .orderBy('reviewedAt', 'DESC')
          .addOrderBy('seat.id', 'DESC');
      } else {
        query
          .addSelect('request.id', 'requestId')
          .addSelect('request.status', 'status')
          .addSelect('request.requestedAt', 'requestedAt')
          .addSelect('request.reviewedAt', 'reviewedAt')
          .addSelect('request.reason', 'reason')
          .addSelect('request.remarks', 'remarks')
          .orderBy('request.requestedAt', 'DESC')
          .addOrderBy('request.id', 'DESC');
      }
      const items = await query
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      return { items, total: Number(count.total), pageSize, closed };
    });
  }

  collegeTransfers(
    viewer: ReportViewer,
    collegeId: string,
    filters: CollegeTransferListDto,
  ) {
    if (viewer?.role !== UserRole.COLLEGE || !collegeId)
      throw new ForbiddenException();
    const pageSize = 10;
    const { page, collegeCourseId, search } = filters;
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      // The engine relieves the previous round's hold only when the same application upgrades.
      const query = this.admissionRecords(manager, viewer, { collegeId })
        .innerJoin(
          AllotmentRound,
          'upgradeRound',
          'upgradeRound.roundNumber = allocationRound.roundNumber + 1 AND upgradeRound.roundType <> :trial',
        )
        .innerJoin(
          Allotment,
          'upgradeSeat',
          'upgradeSeat.roundId = upgradeRound.id AND upgradeSeat.applicationId = application.id ' +
            'AND upgradeSeat.isTrial = false AND upgradeSeat.collegeCourseId <> offering.id',
        )
        .innerJoin('upgradeSeat.collegeCourse', 'destination')
        .leftJoin(
          'destination.course',
          'localCourse',
          'destination.collegeId = college.id',
        )
        .andWhere(
          'enrolment.status = :upgraded AND enrolment.admissionType = :temporary',
          {
            upgraded: AdmissionStatus.UPGRADED,
            temporary: AdmissionType.TEMPORARY,
          },
        )
        .andWhere('seat.status = :released', {
          released: AllotmentStatus.UPGRADED_RELIEVED,
        })
        .andWhere('allocationRound.status IN (:...finished)', {
          finished: [RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED],
        })
        .andWhere('upgradeRound.status IN (:...published)', {
          published: publishedRoundStatuses,
        });

      const programmes = await query
        .clone()
        .select('offering.id', 'id')
        .addSelect('course.courseName', 'name')
        .addSelect('offering.category', 'funding')
        .distinct(true)
        .orderBy('course.courseName', 'ASC')
        .addOrderBy('offering.category', 'ASC')
        .getRawMany();
      if (collegeCourseId)
        query.andWhere('offering.id = :collegeCourseId', { collegeCourseId });
      const name = "COALESCE(NULLIF(profile.fullName, ''), account.name)";
      query
        .leftJoin('application.applicantProfile', 'profile')
        .innerJoin('application.user', 'account');
      if (search?.trim()) {
        query.andWhere(
          '(LOCATE(:term, application.applicationNumber) > 0 OR LOCATE(:term, ' +
            name +
            ') > 0)',
          { term: search.trim() },
        );
      }
      const count = await query.clone().select('COUNT(*)', 'total').getRawOne();
      const items = await query
        .select('enrolment.id', 'id')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .addSelect(name, 'studentName')
        .addSelect('course.courseName', 'courseName')
        .addSelect('offering.category', 'funding')
        .addSelect('enrolment.admittedQuota', 'quota')
        .addSelect('enrolment.admissionDate', 'admissionDate')
        .addSelect('enrolment.endedAt', 'releasedAt')
        .addSelect('allocationRound.roundNumber', 'previousRound')
        .addSelect('upgradeRound.roundNumber', 'upgradeRound')
        .addSelect(
          "CASE WHEN destination.collegeId = college.id THEN 'INTERNAL' ELSE 'EXTERNAL' END",
          'transferType',
        )
        .addSelect('localCourse.courseName', 'localCourseName')
        .addSelect(
          'CASE WHEN destination.collegeId = college.id THEN destination.category END',
          'localFunding',
        )
        .addSelect(
          (subquery) =>
            subquery
              .select('certificate.status')
              .from(TransferCertificate, 'certificate')
              .where(
                'certificate.allotmentId = seat.id AND certificate.collegeId = college.id',
              )
              .andWhere(
                'certificate.applicationId = application.id AND certificate.isDuplicate = false',
              )
              .orderBy('certificate.createdAt', 'DESC')
              .addOrderBy('certificate.id', 'DESC')
              .limit(1),
          'transferCertificateStatus',
        )
        .orderBy('enrolment.endedAt', 'DESC')
        .addOrderBy('enrolment.id', 'ASC')
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      return { items, programmes, total: Number(count.total), pageSize };
    });
  }

  collegeAdmitted(
    viewer: ReportViewer,
    collegeId: string,
    filters: CollegeAdmittedListDto,
  ) {
    if (viewer?.role !== UserRole.COLLEGE || !collegeId)
      throw new ForbiddenException();
    const pageSize = 10;
    const { page, collegeCourseId, admissionType, feeStatus, search } = filters;
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      // A student may have paid on a previous application. Failed attempts must not duplicate a seat.
      const fees = manager
        .createQueryBuilder(AdmissionPayment, 'payment')
        .select('payment.userId', 'ownerId')
        .addSelect(
          "COUNT(CASE WHEN payment.status <> 'FAILED' THEN 1 END)",
          'currentCount',
        )
        .addSelect(
          "MAX(CASE WHEN payment.status <> 'FAILED' THEN payment.status END)",
          'currentStatus',
        )
        .addSelect(
          "MAX(CASE WHEN payment.status <> 'FAILED' THEN payment.amountPaise END)",
          'amountPaise',
        )
        .addSelect(
          "MAX(CASE WHEN payment.status = 'PAID' THEN payment.paidAt END)",
          'paidAt',
        )
        .addSelect(
          "MAX(CASE WHEN payment.status <> 'FAILED' THEN payment.transactionId END)",
          'transactionId',
        )
        .groupBy('payment.userId');
      const status = `CASE WHEN fee.ownerId IS NULL THEN 'MISSING'
        WHEN fee.currentCount = 0 THEN 'FAILED'
        WHEN fee.currentCount > 1 THEN 'REVIEW'
        ELSE fee.currentStatus END`;
      const query = this.admissionRecords(manager, viewer, { collegeId })
        .leftJoin(
          '(' + fees.getQuery() + ')',
          'fee',
          'fee.ownerId = enrolment.userId',
        )
        .leftJoin('application.applicantProfile', 'profile')
        .innerJoin('application.user', 'account')
        .andWhere('enrolment.status IN (:...current)', {
          current: [
            AdmissionStatus.ACTIVE,
            AdmissionStatus.WITHDRAWAL_REQUESTED,
          ],
        });
      if (collegeCourseId)
        query.andWhere('offering.id = :collegeCourseId', { collegeCourseId });
      if (admissionType)
        query.andWhere('enrolment.admissionType = :admissionType', {
          admissionType,
        });
      if (feeStatus)
        query.andWhere('(' + status + ') = :feeStatus', { feeStatus });
      const name = "COALESCE(NULLIF(profile.fullName, ''), account.name)";
      if (search?.trim()) {
        query.andWhere(
          '(LOCATE(:term, application.applicationNumber) > 0 OR ' +
            'LOCATE(:term, enrolment.admissionNumber) > 0 OR LOCATE(:term, ' +
            name +
            ') > 0)',
          { term: search.trim() },
        );
      }
      const count = await query.clone().select('COUNT(*)', 'total').getRawOne();
      const items = await query
        .select('enrolment.id', 'id')
        .addSelect('seat.id', 'allotmentId')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .addSelect(name, 'studentName')
        .addSelect('course.courseName', 'courseName')
        .addSelect('offering.category', 'funding')
        .addSelect('enrolment.admissionNumber', 'admissionNumber')
        .addSelect('enrolment.admissionDate', 'admissionDate')
        .addSelect('enrolment.permanentAdmissionDate', 'permanentAdmissionDate')
        .addSelect('enrolment.admissionType', 'admissionType')
        .addSelect('enrolment.status', 'admissionStatus')
        .addSelect('enrolment.admittedQuota', 'quota')
        .addSelect('seat.indexMark', 'indexMark')
        .addSelect(status, 'feeStatus')
        .addSelect(
          'CASE WHEN fee.currentCount = 1 THEN fee.amountPaise END',
          'amountPaise',
        )
        .addSelect(
          'CASE WHEN fee.currentCount = 1 THEN fee.paidAt END',
          'paidAt',
        )
        .addSelect(
          'CASE WHEN fee.currentCount = 1 THEN fee.transactionId END',
          'transactionId',
        )
        .orderBy('enrolment.admissionDate', 'DESC')
        .addOrderBy('enrolment.id', 'ASC')
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      return { items, total: Number(count.total), pageSize };
    });
  }

  private reportStatuses(
    manager: EntityManager,
    viewer: ReportViewer,
    scope: ReportScopeDto,
  ) {
    // Keep completed exits even if the application later receives another seat.
    const admissions = this.admissionRecords(manager, viewer, scope)
      .andWhere('enrolment.status IN (:...recorded)', {
        recorded: [
          AdmissionStatus.ACTIVE,
          AdmissionStatus.WITHDRAWAL_REQUESTED,
          AdmissionStatus.WITHDRAWN,
          AdmissionStatus.CANCELLED,
        ],
      })
      .select('offering.id', 'offeringId')
      .addSelect(
        "CASE WHEN enrolment.status = 'WITHDRAWN' THEN 'WITHDRAWN' " +
          "WHEN enrolment.status = 'CANCELLED' THEN 'ADMISSION_CANCELLED' " +
          "WHEN enrolment.admissionType = 'PERMANENT' THEN 'PERMANENT_ADMITTED' " +
          "WHEN enrolment.admissionType = 'TEMPORARY' THEN 'TEMPORARY_ADMITTED' END",
        'status',
      )
      .addSelect(
        "CASE WHEN enrolment.status = 'WITHDRAWAL_REQUESTED' THEN enrolment.id END",
        'withdrawalId',
      );
    const offers = this.currentSeats(manager, viewer, scope)
      .andWhere('course.courseType = :courseType', {
        courseType: CourseType.UG,
      })
      .andWhere('seat.status IN (:...offerStatuses)', {
        offerStatuses: [
          AllotmentStatus.ALLOTTED,
          AllotmentStatus.CANCELLED_NON_REPORTING,
          AllotmentStatus.REJECTED_VERIFICATION,
          AllotmentStatus.UPGRADED_RELIEVED,
        ],
      })
      .select('offering.id', 'offeringId')
      .addSelect('seat.status', 'status')
      .addSelect('NULL', 'withdrawalId');
    return manager
      .createQueryBuilder()
      .select('records.*')
      .from(
        '(' + admissions.getQuery() + ' UNION ALL ' + offers.getQuery() + ')',
        'records',
      )
      .setParameters({
        ...admissions.getParameters(),
        ...offers.getParameters(),
      });
  }

  private summaryQuery(
    manager: EntityManager,
    viewer: ReportViewer,
    filters: AdmissionSummaryDto,
  ) {
    const seats = this.reportStatuses(manager, viewer, filters);

    const query = this.offerings(manager, viewer, filters)
      .leftJoin(
        '(' + seats.getQuery() + ')',
        'currentSeat',
        'currentSeat.offeringId = offering.id',
      )
      .setParameters(seats.getParameters())
      .andWhere('course.courseType = :courseType', {
        courseType: CourseType.UG,
      })
      .select('COUNT(currentSeat.withdrawalId)', 'pendingWithdrawals');

    const columns: string[] = [];
    if (filters.groupBy !== AdmissionGrouping.COURSE) {
      columns.push('collegeId', 'college');
      query
        .addSelect('college.id', 'collegeId')
        .addSelect('college.collegeName', 'college')
        .addGroupBy('college.id')
        .addGroupBy('college.collegeName')
        .addOrderBy('college.collegeName', 'ASC')
        .addOrderBy('college.id', 'ASC');
    }
    if (filters.groupBy !== AdmissionGrouping.COLLEGE) {
      columns.push('courseId', 'course');
      query
        .addSelect('course.id', 'courseId')
        .addSelect('course.courseName', 'course')
        .addGroupBy('course.id')
        .addGroupBy('course.courseName')
        .addOrderBy('course.courseName', 'ASC')
        .addOrderBy('course.id', 'ASC');
    }
    const statuses = {
      permanent: AllotmentStatus.PERMANENT_ADMITTED,
      temporary: AllotmentStatus.TEMPORARY_ADMITTED,
      awaitingReporting: AllotmentStatus.ALLOTTED,
      withdrawn: AllotmentStatus.WITHDRAWN,
      cancelled: AllotmentStatus.ADMISSION_CANCELLED,
      notReported: AllotmentStatus.CANCELLED_NON_REPORTING,
      verificationRejected: AllotmentStatus.REJECTED_VERIFICATION,
    };
    for (const [name, status] of Object.entries(statuses)) {
      query
        .addSelect(
          'COUNT(CASE WHEN currentSeat.status = :' + name + ' THEN 1 END)',
          name,
        )
        .setParameter(name, status);
    }
    const counts = [...Object.keys(statuses), 'pendingWithdrawals'];
    columns.push('admitted', ...counts);
    return { query, columns, counts };
  }

  private async groupedPage(
    manager: EntityManager,
    query: SelectQueryBuilder<CollegeCourse>,
    filters: ReportPageDto,
  ) {
    const count = await manager
      .createQueryBuilder()
      .select('COUNT(*)', 'total')
      .from('(' + query.clone().orderBy().getQuery() + ')', 'groupsForReport')
      .setParameters(query.getParameters())
      .getRawOne();
    const items = await query
      .offset((filters.page - 1) * filters.pageSize)
      .limit(filters.pageSize)
      .getRawMany();
    return { items, total: Number(count.total) };
  }

  summaryPage(viewer: ReportViewer, filters: AdmissionSummaryPageDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const { query, counts } = this.summaryQuery(manager, viewer, filters);
      const result = await this.groupedPage(manager, query, filters);
      this.normalizeSummary(result.items, counts);
      return result;
    });
  }

  async admissionSummary(viewer: ReportViewer, filters: AdmissionSummaryDto) {
    const { query, columns, counts } = this.summaryQuery(
      this.dataSource.manager,
      viewer,
      filters,
    );
    const items = await query.getRawMany<Record<string, string | number>>();
    this.normalizeSummary(items, counts);
    return { columns, items };
  }

  private normalizeSummary(
    items: Record<string, string | number>[],
    counts: string[],
  ) {
    for (const item of items) {
      for (const name of counts) item[name] = Number(item[name]);
      item.admitted = Number(item.permanent) + Number(item.temporary);
    }
  }

  async admissionSummaryCsv(
    viewer: ReportViewer,
    filters: AdmissionSummaryDto,
  ) {
    const { columns, items } = await this.admissionSummary(viewer, filters);
    const lines = [columns.join(',')];
    for (const item of items)
      lines.push(columns.map((column) => csvValue(item[column])).join(','));
    return Buffer.from('\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
  }

  overview(viewer: ReportViewer, scope: ReportScopeDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const rows = await this.reportStatuses(manager, viewer, scope)
        .select('records.status', 'status')
        .addSelect('COUNT(*)', 'total')
        .addSelect('COUNT(records.withdrawalId)', 'pending')
        .groupBy('records.status')
        .getRawMany<{
          status: AllotmentStatus;
          total: string;
          pending: string;
        }>();
      const byStatus = Object.fromEntries(
        Object.values(AllotmentStatus).map((status) => [status, 0]),
      );
      let pendingWithdrawals = 0;
      for (const row of rows) {
        byStatus[row.status] = Number(row.total);
        pendingWithdrawals += Number(row.pending);
      }
      const admitted =
        byStatus[AllotmentStatus.PERMANENT_ADMITTED] +
        byStatus[AllotmentStatus.TEMPORARY_ADMITTED];
      return { admitted, pendingWithdrawals, byStatus };
    });
  }

  private roundQuery(
    manager: EntityManager,
    viewer: ReportViewer,
    scope: ReportScopeDto,
  ) {
    const query = this.offerings(manager, viewer, scope)
      .innerJoin(
        Allotment,
        'seat',
        'seat.collegeCourseId = offering.id AND seat.isTrial = false',
      )
      .innerJoin('seat.round', 'allocationRound')
      .innerJoin('seat.application', 'application')
      .andWhere('allocationRound.roundType <> :trial', {
        trial: RoundType.TRIAL,
      })
      .andWhere("application.applicationType IN ('0','UG')")
      .select('allocationRound.id', 'roundId')
      .addSelect('allocationRound.roundNumber', 'roundNumber')
      .addSelect('allocationRound.roundType', 'roundType')
      .addSelect('allocationRound.status', 'roundStatus')
      .addSelect('seat.allottedQuota', 'quota')
      .addSelect('seat.status', 'status')
      .addSelect('COUNT(*)', 'total')
      .groupBy('allocationRound.id')
      .addGroupBy('allocationRound.roundNumber')
      .addGroupBy('allocationRound.roundType')
      .addGroupBy('allocationRound.status')
      .addGroupBy('seat.allottedQuota')
      .addGroupBy('seat.status')
      .orderBy('allocationRound.roundNumber', 'DESC')
      .addOrderBy('seat.allottedQuota', 'ASC')
      .addOrderBy('seat.status', 'ASC')
      .addOrderBy('allocationRound.id', 'ASC');
    return this.restrictCollegeRounds(query, viewer);
  }

  roundsPage(viewer: ReportViewer, filters: ReportPageDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const result = await this.groupedPage(
        manager,
        this.roundQuery(manager, viewer, filters),
        filters,
      );
      const vacancyRounds = this.offerings(manager, viewer, filters)
        .innerJoin(
          SeatVacancy,
          'vacancy',
          'vacancy.collegeCourseId = offering.id',
        )
        .innerJoin(
          AllotmentRound,
          'allocationRound',
          'allocationRound.id = vacancy.roundId',
        )
        .andWhere('allocationRound.roundType <> :trial', {
          trial: RoundType.TRIAL,
        })
        .andWhere('course.courseType = :courseType', {
          courseType: CourseType.UG,
        })
        .select('allocationRound.id', 'roundId')
        .addSelect('allocationRound.roundNumber', 'roundNumber')
        .addSelect('allocationRound.roundType', 'roundType')
        .distinct(true)
        .orderBy('allocationRound.roundNumber', 'DESC');
      const rounds = await this.restrictCollegeRounds(vacancyRounds, viewer).getRawMany();
      return { ...result, rounds };
    });
  }

  async rounds(viewer: ReportViewer, scope: ReportScopeDto) {
    const rows = await this.roundQuery(
      this.dataSource.manager,
      viewer,
      scope,
    ).getRawMany();
    return rows.map((row) => ({ ...row, total: Number(row.total) }));
  }

  async collegeStatistics(viewer: ReportViewer) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const colleges = await manager
        .createQueryBuilder(College, 'college')
        .leftJoin('college.district', 'district')
        .leftJoin('college.typeMapping', 'mapping')
        .leftJoin('mapping.collegeType', 'type')
        .select([
          'college.id',
          'college.collegeCode',
          'college.collegeName',
          'college.collegeCategory',
          'college.isActive',
          'district.id',
          'district.districtName',
          'mapping.id',
          'type.id',
          'type.name',
        ])
        .orderBy('college.collegeName', 'ASC')
        .getMany();

      const offerings = await this.offerings(manager, viewer, {})
        .leftJoin('course.department', 'department')
        .andWhere('course.courseType = :type', { type: CourseType.UG })
        .select('offering.id', 'id')
        .addSelect('college.id', 'collegeId')
        .addSelect('course.id', 'courseId')
        .addSelect('course.courseName', 'course')
        .addSelect('offering.category', 'offeringCategory')
        .addSelect('department.isActive', 'departmentActive')
        .addSelect('department.code', 'departmentCode')
        .addSelect('department.name', 'department')
        .addSelect('offering.seatsCount', 'seats')
        .addSelect(
          'CASE WHEN college.isActive AND course.isActive AND offering.isActive THEN 1 ELSE 0 END',
          'active',
        )
        .orderBy('course.courseName', 'ASC')
        .addOrderBy('offering.id', 'ASC')
        .getRawMany();

      const applications = await this.offerings(manager, viewer, {})
        .innerJoin(
          ApplicantOption,
          'choice',
          'choice.collegeCourseId = offering.id AND choice.isActive = true',
        )
        .innerJoin('choice.application', 'application')
        .andWhere("application.applicationType IN ('0','UG')")
        .andWhere('course.courseType = :type', { type: CourseType.UG })
        .select('college.id', 'id')
        .addSelect('COUNT(DISTINCT application.id)', 'total')
        .addSelect(
          'COUNT(DISTINCT CASE WHEN application.submittedAt IS NOT NULL THEN application.id END)',
          'submitted',
        )
        .groupBy('college.id')
        .getRawMany();
      const admitted = await this.currentSeats(manager, viewer, {})
        .andWhere('seat.status IN (:...admitted)', {
          admitted: [
            AllotmentStatus.PERMANENT_ADMITTED,
            AllotmentStatus.TEMPORARY_ADMITTED,
          ],
        })
        .select('offering.id', 'id')
        .addSelect('COUNT(DISTINCT seat.applicationId)', 'students')
        .groupBy('offering.id')
        .getRawMany();
      const counts = new Map(applications.map((row) => [row.id, row]));
      const studentCounts = new Map(
        admitted.map((row) => [row.id, Number(row.students)]),
      );
      return {
        colleges: colleges.map((college) => ({
          id: college.id,
          collegeName: college.collegeName,
          collegeCode: college.collegeCode,
          category: college.collegeCategory,
          active: college.isActive,
          district: college.district?.districtName,
          types: college.typeMapping
            .map((mapping) => mapping.collegeType?.name)
            .filter(Boolean),
          totalApplications: Number(counts.get(college.id)?.total ?? 0),
          completedApplications: Number(counts.get(college.id)?.submitted ?? 0),
        })),
        offerings: offerings.map((row) => ({
          ...row,
          active: !!Number(row.active),
          departmentActive: !!Number(row.departmentActive),
          students: studentCounts.get(row.id) ?? 0,
        })),
      };
    });
  }

  async studentReportFilters() {
    const categories = await this.dataSource
      .getRepository(ReservationCategory)
      .find({
        select: { code: true },
        order: { code: 'ASC' },
      });
    return {
      categories: categories.map((item) => item.code),
      genders: Object.values(Gender),
      quotas: Object.values(AllotmentQuotaType),
    };
  }

  studentReport(viewer: ReportViewer, filters: StudentReportDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const { collegeId, courseId, gender, category, quota, page, pageSize } =
        filters;
      const query = manager
        .createQueryBuilder(Application, 'application')
        .leftJoin('application.applicantProfile', 'profile')
        .leftJoin('application.user', 'account')
        .leftJoin(
          ApplicantReservation,
          'reservation',
          'reservation.applicationId = application.id',
        )
        .leftJoin('reservation.category', 'category')
        .leftJoin('reservation.nominee', 'nominee')
        .where("application.applicationType IN ('0','UG')");
      if (gender) query.andWhere('profile.gender = :gender', { gender });
      if (category) query.andWhere('category.code = :category', { category });
      const choices = manager
        .createQueryBuilder(ApplicantOption, 'choice')
        .innerJoin('choice.collegeCourse', 'offering')
        .where('choice.isActive = true');
      if (quota) {
        const seats = this.currentSeats(manager, viewer, filters)
          .select('seat.applicationId')
          .andWhere('seat.allottedQuota = :quota', { quota })
          .andWhere('seat.status IN (:...currentStatuses)', {
            currentStatuses: [
              AllotmentStatus.ALLOTTED,
              AllotmentStatus.TEMPORARY_ADMITTED,
              AllotmentStatus.PERMANENT_ADMITTED,
            ],
          });
        query.andWhere(
          'application.id IN (' + seats.getQuery() + ')',
          seats.getParameters(),
        );
        const matchingSeats = seats.addSelect('seat.collegeCourseId');
        choices.andWhere(
          '(choice.applicationId, choice.collegeCourseId) IN (' +
            matchingSeats.getQuery() +
            ')',
          matchingSeats.getParameters(),
        );
      }
      if (collegeId)
        choices.andWhere('offering.collegeId = :collegeId', { collegeId });
      if (courseId)
        choices.andWhere('offering.courseId = :courseId', { courseId });
      if (!quota && (collegeId || courseId)) {
        const selected = choices.clone().select('choice.applicationId');
        query.andWhere(
          'application.id IN (' + selected.getQuery() + ')',
          selected.getParameters(),
        );
      }
      const total = await query.getCount();
      const rows = await query
        .select('application.id', 'id')
        .addSelect('application.applicationNumber', 'appNo')
        .addSelect(
          "COALESCE(NULLIF(profile.fullName, ''), account.name)",
          'name',
        )
        .addSelect('profile.gender', 'gender')
        .addSelect('profile.mobileNumber', 'mobile')
        .addSelect('category.code', 'category')
        .addSelect('nominee.code', 'nomineeCode')
        .addSelect(
          'CASE WHEN reservation.id IS NULL OR (nominee.id IS NULL AND (reservation.nomineeTypeId IS NOT NULL OR reservation.legacyNomineeTypeId IS NOT NULL)) THEN 0 ELSE 1 END',
          'nomineeKnown',
        )
        .addSelect('reservation.isEws', 'ews')
        .addSelect('reservation.isOec', 'oec')
        .addSelect('reservation.isPwbd', 'pwd')
        .addSelect('profile.isKeralite', 'keralite')
        .orderBy('application.applicationNumber', 'ASC')
        .addOrderBy('application.id', 'ASC')
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      const indices = rows.length
        ? await choices
            .leftJoin('choice.applicantIndex', 'marks')
            .andWhere('choice.applicationId IN (:...ids)', {
              ids: rows.map((row) => row.id),
            })
            .select('choice.applicationId', 'id')
            .addSelect('COUNT(*)', 'options')
            .addSelect(
              'CASE WHEN COUNT(*) = 1 THEN MAX(marks.totalIndex) END',
              'mark',
            )
            .groupBy('choice.applicationId')
            .getRawMany()
        : [];
      const byId = new Map(indices.map((item) => [item.id, item]));
      return {
        total,
        items: rows.map((row) => ({
          ...row,
          klm: Number(row.nomineeKnown)
            ? Number(row.nomineeCode === 'KLM')
            : null,
          ulm: Number(row.nomineeKnown)
            ? Number(row.nomineeCode === 'ULM')
            : null,
          mark: byId.get(row.id)?.mark ?? null,
          options: Number(byId.get(row.id)?.options ?? 0),
        })),
      };
    });
  }

  async applications() {
    const rows = await this.dataSource
      .createQueryBuilder(Application, 'application')
      .select('application.status', 'status')
      .addSelect('COUNT(application.submittedAt)', 'submitted')
      .addSelect('COUNT(*)', 'total')
      .addSelect(
        'SUM(CASE WHEN application.isApplicationFeePaid = true THEN 1 ELSE 0 END)',
        'paid',
      )
      .where("application.applicationType IN ('0','UG')")
      .groupBy('application.status')
      .getRawMany<{
        status: string;
        total: string;
        paid: string;
        submitted: string;
      }>();
    const byStatus: Record<string, number> = {};
    let total = 0,
      paid = 0;
    for (const row of rows) {
      const status = ApplicationStatus[Number(row.status)] ?? row.status;
      byStatus[status] = (byStatus[status] ?? 0) + Number(row.total);
      total += Number(row.total);
      paid += Number(row.paid);
    }
    const submitted = rows.reduce((sum, row) => sum + Number(row.submitted), 0);
    return {
      total,
      paid,
      unpaid: total - paid,
      byStatus,
      submitted,
      pending: total - submitted,
    };
  }

  monitoringFilters(viewer: ReportViewer) {
    return this.offerings(this.dataSource.manager, viewer, {})
      .innerJoin(
        Allotment,
        'seat',
        'seat.collegeCourseId = offering.id AND seat.isTrial = false',
      )
      .innerJoin(
        'seat.round',
        'allocationRound',
        'allocationRound.roundType <> :trial',
        { trial: RoundType.TRIAL },
      )
      .innerJoin('seat.application', 'application')
      .andWhere("application.applicationType IN ('0','UG')")
      .select('college.id', 'collegeId')
      .addSelect('college.collegeName', 'college')
      .addSelect('course.id', 'courseId')
      .addSelect('course.courseName', 'course')
      .addSelect('seat.allottedQuota', 'quota')
      .distinct(true)
      .orderBy('college.collegeName', 'ASC')
      .addOrderBy('course.courseName', 'ASC')
      .getRawMany();
  }

  withdrawals(viewer: ReportViewer, filters: WithdrawalReportDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const query = this.offerings(manager, viewer, filters)
        .innerJoin(
          Allotment,
          'seat',
          'seat.collegeCourseId = offering.id AND seat.isTrial = false',
        )
        .innerJoin(
          'seat.round',
          'allocationRound',
          'allocationRound.roundType <> :trial',
          { trial: RoundType.TRIAL },
        )
        .innerJoin('seat.application', 'application')
        .innerJoin(
          WithdrawalRequest,
          'request',
          'request.allotmentId = seat.id AND request.applicationId = application.id',
        )
        .leftJoin('application.applicantProfile', 'profile')
        .andWhere("application.applicationType IN ('0','UG')");
      if (filters.status)
        query.andWhere('request.status = :status', { status: filters.status });
      if (filters.quota)
        query.andWhere('seat.allottedQuota = :quota', { quota: filters.quota });

      const { page, pageSize } = filters;
      const count = await query.clone().select('COUNT(*)', 'total').getRawOne();
      const items = await query
        .select('request.id', 'requestId')
        .addSelect(
          (certificate) =>
            certificate
              .select('tc.status')
              .from(TransferCertificate, 'tc')
              .where('tc.allotmentId = seat.id AND tc.isDuplicate = false')
              .andWhere('tc.status <> :revokedTc', {
                revokedTc: TcStatus.REVOKED,
              })
              .orderBy('tc.createdAt', 'DESC')
              .limit(1),
          'transferCertificateStatus',
        )
        .addSelect(
          (certificate) =>
            certificate
              .select('cc.status')
              .from(CourseConductCertificate, 'cc')
              .where('cc.allotmentId = seat.id')
              .andWhere('cc.status <> :revokedCc', {
                revokedCc: ConductCertificateStatus.REVOKED,
              })
              .orderBy('cc.createdAt', 'DESC')
              .limit(1),
          'conductCertificateStatus',
        )
        .addSelect('request.requestedAt', 'requestedAt')
        .addSelect('request.reviewedAt', 'reviewedAt')
        .addSelect('request.status', 'status')
        .addSelect('seat.id', 'allotmentId')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .addSelect('profile.fullName', 'studentName')
        .addSelect('college.collegeName', 'college')
        .addSelect('course.courseName', 'course')
        .addSelect('seat.allottedQuota', 'quota')
        .orderBy('request.requestedAt', 'DESC')
        .addOrderBy('request.id', 'DESC')
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      return { page, pageSize, total: Number(count.total), items };
    });
  }

  private studentRows(
    manager: EntityManager,
    viewer: ReportViewer,
    scope: ReportScopeDto,
    status?: AllotmentStatus,
  ) {
    const query = this.currentSeats(manager, viewer, scope)
      .leftJoin(Admission, 'enrolment', 'enrolment.allotmentId = seat.id')
      .leftJoin('application.applicantProfile', 'profile')
      .select('seat.id', 'allotmentId')
      .addSelect('enrolment.admissionNumber', 'admissionNumber')
      .addSelect('enrolment.admissionDate', 'admissionDate')
      .addSelect('enrolment.status', 'admissionStatus')
      .addSelect('application.applicationNumber', 'applicationNumber')
      .addSelect('profile.fullName', 'studentName')
      .addSelect('college.collegeName', 'college')
      .addSelect('course.courseName', 'course')
      .addSelect('offering.id', 'collegeCourseId')
      .addSelect('allocationRound.roundNumber', 'roundNumber')
      .addSelect('seat.status', 'status')
      .addSelect('seat.allottedQuota', 'quota')
      .addSelect('seat.generalRank', 'generalRank')
      .addSelect('seat.indexMark', 'indexMark')
      .addSelect('seat.decisionSubmittedAt', 'decisionAt')
      .orderBy('offering.id', 'ASC')
      .addOrderBy('seat.generalRank', 'ASC')
      .addOrderBy('seat.id', 'ASC');
    if (status) query.andWhere('seat.status = :status', { status });
    return query;
  }

  students(viewer: ReportViewer, filters: AllotmentReportDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const query = this.studentRows(
        manager,
        viewer,
        filters,
        filters.status,
      ).addSelect('withdrawal.id', 'pendingWithdrawalId');
      if (filters.quota)
        query.andWhere('seat.allottedQuota = :quota', { quota: filters.quota });
      const { page, pageSize } = filters;
      const count = await query
        .clone()
        .orderBy()
        .select('COUNT(*)', 'total')
        .getRawOne();
      const items = await query
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      return { page, pageSize, total: Number(count.total), items };
    });
  }

  vacancies(viewer: ReportViewer, roundId: string, filters: ReportPageDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      const round = await manager.findOneBy(AllotmentRound, {
        id: roundId,
        roundType: Not(RoundType.TRIAL),
      });
      if (!round || (viewer?.role === UserRole.COLLEGE && !publishedRoundStatuses.includes(round.status)))
        throw new NotFoundException('Round unavailable');
      const query = this.offerings(manager, viewer, filters).innerJoin(
        SeatVacancy,
        'vacancy',
        'vacancy.collegeCourseId = offering.id AND vacancy.roundId = :roundId',
        { roundId },
      );
      query.andWhere('course.courseType = :courseType', {
        courseType: CourseType.UG,
      });
      const available = (capOnly: boolean) =>
        QUOTA_COLUMN_PAIRS.filter((pair) => !capOnly || pair.isCap)
          .map((pair) => 'COALESCE(vacancy.' + pair.availCol + ', 0)')
          .join(' + ');
      const cap = available(true);
      const physical = available(false);
      const closed = await admissionsAreClosed(manager);
      // These seats stay outside the round's available inventory.
      const withdrawalsAfterClosure = await this.offerings(
        manager,
        viewer,
        filters,
      )
        .innerJoin(
          Allotment,
          'withdrawn',
          'withdrawn.collegeCourseId = offering.id',
        )
        .innerJoin('withdrawn.round', 'exitRound')
        .innerJoin('withdrawn.application', 'exitApplication')
        .andWhere("exitApplication.applicationType IN ('0','UG')")
        .andWhere('course.courseType = :courseType', {
          courseType: CourseType.UG,
        })
        .andWhere(
          'withdrawn.roundId = :roundId AND withdrawn.isTrial = false AND exitRound.roundType <> :trial',
          { roundId, trial: RoundType.TRIAL },
        )
        .andWhere('withdrawn.status = :withdrawnStatus', {
          withdrawnStatus: AllotmentStatus.WITHDRAWN,
        })
        .andWhere(
          "JSON_LENGTH(withdrawn.admissionExit, '$.releasedRoundIds') = 0",
        )
        .select('COUNT(*)', 'total')
        .getRawOne();
      const totals = await query
        .clone()
        .select('COUNT(*)', 'total')
        .addSelect('SUM(' + cap + ')', 'capAvailable')
        .addSelect('SUM(' + physical + ')', 'physicalAvailable')
        .getRawOne();
      if (viewer.role === UserRole.COLLEGE && !Number(totals.total))
        throw new NotFoundException('Round unavailable');
      query
        .select('offering.id', 'collegeCourseId')
        .addSelect('college.collegeName', 'college')
        .addSelect('course.courseName', 'course')
        .addSelect(cap, 'capAvailable')
        .addSelect(physical, 'physicalAvailable');
      for (const quota of QUOTA_COLUMN_PAIRS) {
        query
          .addSelect('vacancy.' + quota.availCol, quota.availCol)
          .addSelect('vacancy.' + quota.allotCol, quota.allotCol);
      }
      const { page, pageSize } = filters;
      const items = await query
        .orderBy('offering.id', 'ASC')
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      return {
        roundId,
        roundNumber: round.roundNumber,
        status: round.status,
        page,
        pageSize,
        total: Number(totals.total),
        admissionsClosed: closed,
        withdrawalsAfterClosure: Number(withdrawalsAfterClosure.total),
        openForAllotment:
          !closed && round.status === RoundStatus.VACANCY_PREPARED
            ? Number(totals.capAvailable)
            : 0,
        capAvailable: Number(totals.capAvailable),
        physicalAvailable: Number(totals.physicalAvailable),
        items,
      };
    });
  }

  admissionStatus() {
    return this.dataSource.transaction(async (manager) => ({
      closed: await admissionsAreClosed(manager),
    }));
  }

  setAdmissionsClosed(viewer: ReportViewer, closed: boolean) {
    if (!viewer?.id || viewer.role !== UserRole.ADMIN)
      throw new ForbiddenException();
    return this.dataSource.transaction(async (manager) => {
      await changeAdmissionClosure(manager, closed, viewer.id);
      if (closed) {
        await this.checkFinalAdmissions(manager, viewer, {});
        const unfinishedRound = await manager
          .createQueryBuilder(AllotmentRound, 'round')
          .where('round.roundType <> :trial', { trial: RoundType.TRIAL })
          .andWhere('round.status NOT IN (:...finished)', {
            finished: [RoundStatus.REPORTING_CLOSED, RoundStatus.COMPLETED],
          })
          .getExists();
        if (unfinishedRound)
          throw new ConflictException(
            'Finish all non-trial rounds before closing admissions',
          );
      }
      return { closed };
    });
  }

  private async checkFinalAdmissions(
    manager: EntityManager,
    viewer: ReportViewer,
    scope: ReportScopeDto,
  ) {
    const latest = await manager.findOne(AllotmentRound, {
      where: { roundType: Not(RoundType.TRIAL) },
      order: { roundNumber: 'DESC' },
    });
    if (
      !latest ||
      ![RoundStatus.COMPLETED, RoundStatus.REPORTING_CLOSED].includes(
        latest.status,
      )
    )
      throw new ConflictException('Close reporting for the latest round first');
    const pending = await this.currentSeats(manager, viewer, scope)
      .andWhere('(seat.status IN (:...unfinished))', {
        unfinished: [
          AllotmentStatus.ALLOTTED,
          AllotmentStatus.TEMPORARY_ADMITTED,
        ],
      })
      .select('seat.id', 'id')
      .limit(1)
      .getRawOne();
    const temporary = await this.admissionRecords(manager, viewer, scope)
      .andWhere('enrolment.status IN (:...active)', {
        active: [AdmissionStatus.ACTIVE, AdmissionStatus.WITHDRAWAL_REQUESTED],
      })
      .andWhere('enrolment.admissionType = :temporary', {
        temporary: AdmissionType.TEMPORARY,
      })
      .getExists();
    if (pending || temporary)
      throw new ConflictException(
        'Resolve outstanding offers and temporary admissions first',
      );
  }

  private finalRegisterQuery(
    manager: EntityManager,
    viewer: ReportViewer,
    scope: ReportScopeDto,
  ) {
    return this.admissionRecords(manager, viewer, scope)
      .leftJoin('application.applicantProfile', 'profile')
      .leftJoin('application.user', 'account')
      .andWhere('seat.status = :admittedStatus', {
        admittedStatus: AllotmentStatus.PERMANENT_ADMITTED,
      })
      .andWhere('enrolment.admissionType = :permanent', {
        permanent: AdmissionType.PERMANENT,
      })
      .andWhere('enrolment.status IN (:...active)', {
        active: [AdmissionStatus.ACTIVE, AdmissionStatus.WITHDRAWAL_REQUESTED],
      })
      .andWhere("application.applicationType IN ('0','UG')")
      .select('enrolment.admissionNumber', 'admissionNumber')
      .addSelect(
        "DATE_FORMAT(enrolment.permanentAdmissionDate, '%Y-%m-%d')",
        'admissionDate',
      )
      .addSelect('enrolment.status', 'admissionStatus')
      .addSelect('application.applicationNumber', 'applicationNumber')
      .addSelect(
        "COALESCE(NULLIF(profile.fullName, ''), account.name)",
        'studentName',
      )
      .addSelect('college.collegeName', 'college')
      .addSelect('course.courseName', 'course')
      .addSelect('offering.id', 'collegeCourseId')
      .addSelect('allocationRound.roundNumber', 'roundNumber')
      .addSelect('enrolment.admittedQuota', 'quota')
      .addSelect('seat.generalRank', 'generalRank')
      .addSelect('seat.indexMark', 'indexMark')
      .addSelect('seat.status', 'status')
      .orderBy('offering.id', 'ASC')
      .addOrderBy('seat.generalRank', 'ASC')
      .addOrderBy('enrolment.id', 'ASC');
  }

  async finalRegister(viewer: ReportViewer, filters: ReportPageDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await this.checkFinalAdmissions(manager, viewer, filters);
      const query = this.finalRegisterQuery(manager, viewer, filters);
      const count = await query
        .clone()
        .orderBy()
        .select('COUNT(*)', 'total')
        .getRawOne();
      const items = await query
        .offset((filters.page - 1) * filters.pageSize)
        .limit(filters.pageSize)
        .getRawMany();
      return { total: Number(count.total), items };
    });
  }

  async finalList(viewer: ReportViewer, scope: ReportScopeDto) {
    return this.dataSource.transaction('REPEATABLE READ', async (manager) => {
      await this.checkFinalAdmissions(manager, viewer, scope);
      const columns = [
        'admissionNumber',
        'applicationNumber',
        'studentName',
        'college',
        'course',
        'collegeCourseId',
        'roundNumber',
        'quota',
        'generalRank',
        'indexMark',
        'status',
        'admissionDate',
        'admissionStatus',
      ];
      const lines = [columns.join(',')];
      const query = this.finalRegisterQuery(manager, viewer, scope);
      for (let offset = 0; ; offset += 1000) {
        const rows = await query.offset(offset).limit(1000).getRawMany();
        for (const row of rows)
          lines.push(columns.map((column) => csvValue(row[column])).join(','));
        if (rows.length < 1000) break;
      }
      return Buffer.from('\uFEFF' + lines.join('\r\n') + '\r\n', 'utf8');
    });
  }
}

function csvValue(value: unknown) {
  const text = String(value ?? '');
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(text) ? "'" + text : text;
  return '"' + safe.replace(/"/g, '""') + '"';
}
