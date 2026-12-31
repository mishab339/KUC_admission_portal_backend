import { DataSource, IsNull } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { SectionVerification } from '@/modules/users/entities/section-verification.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { ApplicationPayment } from '@/modules/applications/entities/application-payment.entity';
import { AdmissionPayment } from '@/modules/admission/entities/admission-payment.entity';
import { Admission, AdmissionStatus, AdmissionType } from '@/modules/admission/entities/admission.entity';
import { WithdrawalRequest } from '@/modules/admission/entities/withdrawal-request.entity';
import { admissionClosureKey } from '@/modules/admission/services/admission-closure';
import { SystemSetting } from '@/modules/system-settings/entities/system-settings.entity';
import { AllotmentRound, RoundStatus, RoundType } from '@/modules/allotment/entities/allotment-round.entity';
import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import { SeatVacancy } from '@/modules/seat-matrix/entities/seat-vacancy.entity';
import { QUOTA_COLUMN_PAIRS } from '@/modules/seat-matrix/services/seat-vacancy.service';
import { CorrectionRequest } from '@/modules/correction/entities/correction-request.entity';
import { applyCorrectionQueue } from '@/modules/correction/services/correction-queues';
import { OptionChangeRequest } from '@/modules/correction/entities/option-correction-request.entity';
import { OptionRequestStatus } from '@/modules/correction/enums/option-correction-request.enum';
import { DefectMemo, DefectMemoStatus } from '@/modules/official-documents/entities/defect-memo.entity';
import { SectionStaffServices } from './section-staffs.service';
import { PermissionModule } from './enum/permission-module.enum';
import { PermissionAction } from './enum/permission-action.enum';

const undergraduate = "application.applicationType IN ('0','UG')";

@Injectable()
export class SectionDashboardService {
  constructor(
    private readonly database: DataSource,
    private readonly staff: SectionStaffServices,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async overview(refresh = false) {
    const key = 'section-dashboard:ug:overview';
    if (refresh) await this.cache.del(key);
    const [totals, closure] = await Promise.all([
      this.cache.wrap(key, () => this.loadOverview(), 30_000),
      this.database.manager.findOneBy(SystemSetting, { key: admissionClosureKey }),
    ]);
    return { ...totals, closed: closure?.value === 'true' };
  }

  private loadOverview() {
    return this.database.transaction('REPEATABLE READ', async manager => {
      const applications = await manager.createQueryBuilder(Application, 'application')
        .where(undergraduate)
        .select('COUNT(DISTINCT application.userId)', 'students')
        .addSelect('COUNT(*)', 'total')
        .addSelect('COUNT(application.submittedAt)', 'submitted')
        .addSelect('COUNT(CASE WHEN application.isApplicationFeePaid = true THEN 1 END)', 'paid')
        .getRawOne();

      const offerings = manager.createQueryBuilder(CollegeCourse, 'offering')
        .innerJoin('offering.college', 'college')
        .innerJoin('offering.course', 'course')
        .where('college.isActive = true AND course.isActive = true AND offering.isActive = true')
        .andWhere('course.courseType = :ug', { ug: CourseType.UG });
      const capacity = await offerings.clone()
        .select('COUNT(DISTINCT college.id)', 'colleges')
        .addSelect('COUNT(DISTINCT course.id)', 'courses')
        .addSelect('SUM(offering.seatsCount)', 'seats').getRawOne();

      const admissions = await manager.createQueryBuilder(Admission, 'admission')
        .innerJoin('admission.application', 'application', 'application.userId = admission.userId')
        .innerJoin('admission.allotment', 'seat', 'seat.applicationId = application.id AND seat.collegeCourseId = admission.collegeCourseId')
        .innerJoin('seat.round', 'allocationRound')
        .where(undergraduate)
        .andWhere('seat.isTrial = false AND allocationRound.roundType <> :trial', { trial: RoundType.TRIAL })
        .andWhere('admission.status IN (:...active)', { active: [AdmissionStatus.ACTIVE, AdmissionStatus.WITHDRAWAL_REQUESTED] })
        .select('COUNT(DISTINCT admission.userId)', 'total')
        .addSelect('COUNT(DISTINCT CASE WHEN admission.admissionType = :permanent THEN admission.userId END)', 'permanent')
        .setParameter('permanent', AdmissionType.PERMANENT).getRawOne();

      const round = await manager.createQueryBuilder(AllotmentRound, 'allocationRound')
        .where('allocationRound.roundType <> :trial', { trial: RoundType.TRIAL })
        .andWhere('allocationRound.status <> :upcoming', { upcoming: RoundStatus.UPCOMING })
        .select(['allocationRound.id', 'allocationRound.roundNumber', 'allocationRound.status'])
        .orderBy('allocationRound.roundNumber', 'DESC').getOne();
      let vacancies: number | null = null;
      if (round && round.status !== RoundStatus.ALLOTMENT_RUNNING) {
        const physical = QUOTA_COLUMN_PAIRS.map(pair => 'COALESCE(vacancy.' + pair.availCol + ', 0)').join(' + ');
        const counts = await offerings.clone()
          .innerJoin(SeatVacancy, 'vacancy', 'vacancy.collegeCourseId = offering.id AND vacancy.roundId = :roundId', { roundId: round.id })
          .select('SUM(' + physical + ')', 'remaining').getRawOne();
        if (counts.remaining != null) vacancies = Number(counts.remaining);
      }
      return {
        students: Number(applications.students), applications: Number(applications.total),
        submitted: Number(applications.submitted), paid: Number(applications.paid),
        colleges: Number(capacity.colleges), courses: Number(capacity.courses),
        seats: Number(capacity.seats ?? 0), vacancies, round: round?.roundNumber ?? null,
        admitted: Number(admissions.total), permanent: Number(admissions.permanent),
      };
    });
  }

  async work(userId: string, staffId: string, refresh = false) {
    if (!staffId || !userId) throw new UnauthorizedException();
    const [corrections, documents, reports, payments, seats, approve] = await this.staff.checkPermissions(staffId, [
      ...[PermissionModule.STUDENT_VERIFICATION, PermissionModule.DOCUMENTS, PermissionModule.REPORTS,
        PermissionModule.PAYMENTS, PermissionModule.SEAT_MATRIX].map(module => ({ module, action: PermissionAction.VIEW })),
      { module: PermissionModule.SEAT_MATRIX, action: PermissionAction.APPROVE },
    ]);
    const verifications = await this.database.manager.countBy(SectionVerification, {
      recipientId: userId,
      approvedAt: IsNull(),
    });
    const allowed = { corrections, documents, reports, payments, matrices: seats && approve };
    const groups = Object.entries(allowed).filter(([, enabled]) => enabled).map(([name]) => name);
    if (!groups.length) return { verifications };

    // Separate permitted queues and reset the daily correction count at midnight IST.
    const day = corrections ? Math.floor((Date.now() + 330 * 60000) / 86400000) : '';
    const key = 'section-dashboard:ug:work:' + groups.join(',') + ':' + day;
    if (refresh) await this.cache.del(key);
    const shared = await this.cache.wrap(key, () => this.loadSharedWork(allowed), 15_000);
    return { ...shared, verifications };
  }

  private loadSharedWork(allowed: {
    corrections: boolean;
    documents: boolean;
    reports: boolean;
    payments: boolean;
    matrices: boolean;
  }) {
    const { corrections, documents, reports, payments, matrices } = allowed;
    return this.database.transaction('REPEATABLE READ', async manager => {
      const counts: Record<string, number> = {};
      if (corrections) {
        const requests = manager.createQueryBuilder(CorrectionRequest, 'request')
          .innerJoin('request.application', 'application');
        counts.unresolved = await applyCorrectionQueue(requests.clone(), 'unresolved').getCount();
        counts.staffReplied = await applyCorrectionQueue(requests.clone(), 'staff_replied').getCount();
        counts.resolvedToday = await applyCorrectionQueue(requests.clone(), 'resolved_today').getCount();
        counts.staffAction = counts.unresolved - counts.staffReplied;
        counts.options = await manager.createQueryBuilder(OptionChangeRequest, 'request')
          .innerJoin('request.application', 'application').where(undergraduate)
          .andWhere('request.status = :pending', { pending: OptionRequestStatus.PENDING_ADMIN_APPROVAL }).getCount();
      }
      if (documents) {
        counts.memos = await manager.createQueryBuilder(DefectMemo, 'memo')
          .innerJoin('memo.application', 'application').leftJoin('memo.allotment', 'seat')
          .where(undergraduate).andWhere('(seat.id IS NULL OR seat.isTrial = false)')
          .andWhere('memo.status = :submitted', { submitted: DefectMemoStatus.RECTIFIED_SUBMITTED }).getCount();
        counts.reconsiderations = await manager.createQueryBuilder(Allotment, 'seat')
          .innerJoin('seat.application', 'application')
          .leftJoin(DefectMemo, 'memo', 'memo.allotmentId = seat.id AND memo.applicationId = application.id')
          .where(undergraduate).andWhere('seat.isTrial = false AND seat.reconsiderationRequestedAt IS NOT NULL')
          .andWhere('(memo.id IS NULL OR memo.status IN (:...pending))', { pending: [DefectMemoStatus.OPEN, DefectMemoStatus.RECTIFIED_SUBMITTED] })
          .select('COUNT(*)', 'total').getRawOne().then(row => Number(row.total));
      }
      if (matrices) {
        counts.matrices = await manager.countBy(SeatMatrix, { status: SeatMatrixStatus.DRAFT });
      }
      if (reports) {
        counts.withdrawals = await manager.createQueryBuilder(WithdrawalRequest, 'request')
          .innerJoin(Allotment, 'seat', 'seat.id = request.allotmentId AND seat.applicationId = request.applicationId')
          .innerJoin('seat.application', 'application').innerJoin('seat.round', 'allocationRound')
          .where(undergraduate).andWhere("request.status = 'PENDING' AND seat.isTrial = false")
          .andWhere('allocationRound.roundType <> :trial', { trial: RoundType.TRIAL }).getCount();
      }
      if (payments) {
        counts.registrationReview = await manager.createQueryBuilder(ApplicationPayment, 'payment')
          .innerJoin('payment.application', 'application').where(undergraduate)
          .andWhere("payment.status = 'REVIEW'").getCount();
        counts.admissionReview = await manager.createQueryBuilder(AdmissionPayment, 'payment')
          .innerJoin(Allotment, 'seat', 'seat.id = payment.allotmentId AND seat.applicationId = payment.applicationId')
          .innerJoin('seat.application', 'application', 'application.userId = payment.userId')
          .innerJoin('seat.round', 'allocationRound').where(undergraduate)
          .andWhere("payment.status = 'REVIEW' AND seat.isTrial = false")
          .andWhere('allocationRound.roundType <> :trial', { trial: RoundType.TRIAL }).getCount();
      }
      return counts;
    });
  }
}
