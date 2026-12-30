import { Admission, AdmissionStatus } from '@/modules/admission/entities/admission.entity';
import { AdmissionPayment, AdmissionPaymentStatus } from '@/modules/admission/entities/admission-payment.entity';
import { Allotment } from '@/modules/allotment/entities/allotment.gemini.entity';
import { RoundType } from '@/modules/allotment/entities/allotment-round.entity';
import { AdmissionFeeReportDto } from '../dto/payment-report.dto';
import { Injectable, Optional } from '@nestjs/common';
import { Brackets, DataSource } from 'typeorm';
import { Application } from '../entities/application.entity';
import { ApplicationPayment, ApplicationPaymentStatus } from '../entities/application-payment.entity';
import { ApplicationType } from '../enum/application-type.enum';
import { FeeCategory } from '../enum/fee-category.enum';
import { PaymentReportDto } from '../dto/payment-report.dto';
import { UniversityPaymentGateway } from './university-payment-gateway';

@Injectable()
export class PaymentReportService {
  constructor(
    private readonly database: DataSource,
    @Optional() private readonly gateway?: UniversityPaymentGateway,
  ) {}

  admissionFees({ page, pageSize, search, status }: AdmissionFeeReportDto) {
    return this.database.transaction('REPEATABLE READ', async (manager) => {
      const query = manager
        .createQueryBuilder(AdmissionPayment, 'fee')
        .innerJoin(
          Allotment,
          'seat',
          'seat.id=fee.allotmentId AND seat.applicationId=fee.applicationId',
        )
        .innerJoin('seat.round', 'allocationRound')
        .innerJoin('seat.application', 'application', 'application.userId = fee.userId')
        .leftJoin('application.user', 'account')
        .leftJoin('application.applicantProfile', 'profile')
        .innerJoin('seat.collegeCourse', 'offering')
        .innerJoin('offering.college', 'college')
        .innerJoin('offering.course', 'course')
        .where('seat.isTrial = false AND allocationRound.roundType <> :trial', {
          trial: RoundType.TRIAL,
        })
        .andWhere('application.applicationType IN (:...types)', {
          types: [String(ApplicationType.UG), 'UG'],
        });
      // One row per original order, even when the account has changed seats.
      const currentAdmission = query.subQuery()
        .select('candidate.id')
        .from(Admission, 'candidate')
        .where('candidate.userId = fee.userId')
        .andWhere('candidate.status IN (:...activeStatuses)', {
          activeStatuses: [AdmissionStatus.ACTIVE, AdmissionStatus.WITHDRAWAL_REQUESTED],
        })
        .orderBy('candidate.admissionDate', 'DESC')
        .addOrderBy('candidate.id', 'DESC')
        .limit(1)
        .getQuery();
      query.leftJoin(Admission, 'currentAdmission', 'currentAdmission.id = ' + currentAdmission)
        .leftJoin('currentAdmission.application', 'currentApplication')
        .leftJoin('currentAdmission.collegeCourse', 'currentOffering')
        .leftJoin('currentOffering.college', 'currentCollege')
        .leftJoin('currentOffering.course', 'currentCourse');
      if (status) query.andWhere('fee.status = :status', { status });
      if (search?.trim())
        query.andWhere(
          '(application.applicationNumber LIKE :term OR currentApplication.applicationNumber LIKE :term OR profile.fullName LIKE :term OR account.name LIKE :term OR fee.transactionId LIKE :term OR fee.id = :orderId)',
          { term: '%' + search.trim() + '%', orderId: search.trim() },
        );
      const total = await query.getCount();
      const items = await query
        .select('fee.id', 'id')
        .addSelect('fee.amountPaise', 'amountPaise')
        .addSelect('application.applicationNumber', 'applicationNumber')
         .addSelect("COALESCE(NULLIF(profile.fullName, ''), account.name)", 'studentName')
        .addSelect('currentApplication.applicationNumber', 'currentApplicationNumber')
        .addSelect('currentAdmission.admissionType', 'admissionType')
        .addSelect('currentAdmission.status', 'admissionStatus')
        .addSelect('currentCollege.collegeName', 'currentCollege')
        .addSelect('currentCourse.courseName', 'currentCourse')
        .addSelect(subquery => subquery.select('COUNT(*)').from(AdmissionPayment, 'otherFee')
          .where('otherFee.userId = fee.userId')
          .andWhere('otherFee.status <> :failed', { failed: AdmissionPaymentStatus.FAILED }), 'openFeeCount')
        .addSelect(subquery => subquery.select('COUNT(*)').from(ApplicationPayment, 'registration')
          .where('registration.transactionId = fee.transactionId'), 'sharedReferenceCount')
        .addSelect('college.collegeName', 'college')
        .addSelect('course.courseName', 'course')
        .addSelect('allocationRound.roundNumber', 'roundNumber')
        .addSelect('fee.transactionId', 'transactionId')
        .addSelect('fee.paidAt', 'paidAt')
        .addSelect('fee.status', 'status')
        .orderBy('allocationRound.roundNumber', 'DESC')
        .addOrderBy('fee.createdAt', 'DESC')
        .addOrderBy('fee.id', 'ASC')
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      return { items, total, gatewayConfigured: !!this.gateway?.admissionFeePaise };
    });
  }

  async readiness() {
    const gateway = this.gateway;
    const feeChecks: {
      category: FeeCategory;
      isOec: boolean;
      configured: boolean;
    }[] = [];
    if (gateway) {
      for (const category of Object.values(FeeCategory)) {
        for (const isOec of [false, true]) {
          let configured = false;
          try {
            const amount = gateway.registrationFeePaise(category, isOec);
            configured =
              amount !== null && Number.isSafeInteger(amount) && amount > 0;
          } catch {
            // A missing tariff must not prevent access to the payment history.
          }
          feeChecks.push({ category, isOec, configured });
        }
      }
    }
    let storageReadable = false;
    try {
      await this.database.getRepository(ApplicationPayment).find({ take: 1 });
      storageReadable = true;
    } catch {
      // Never expose database or provider error details in the readiness response.
    }
    return { gatewayConfigured: !!gateway, storageReadable, feeChecks };
  }

  list(filters: PaymentReportDto) {
    return this.database.transaction('REPEATABLE READ', async (manager) => {
      const { page, pageSize, status, feeCategory, feeState } = filters;
      const query = manager
        .createQueryBuilder(Application, 'application')
        .leftJoin(
          ApplicationPayment,
          'payment',
          'payment.applicationId = application.id',
        )
        .leftJoin('application.applicantProfile', 'profile')
        .leftJoin('application.user', 'account')
        .where('application.applicationType IN (:...types)', {
          types: [String(ApplicationType.UG), 'UG'],
        });

      const studentName =
        "COALESCE(NULLIF(profile.fullName, ''), account.name)";
      const category = 'COALESCE(payment.feeCategory, application.feeCategory)';
      if (feeCategory)
        query.andWhere(category + ' = :feeCategory', { feeCategory });
      if (feeState)
        query.andWhere('application.isApplicationFeePaid = :paid', {
          paid: feeState === 'paid',
        });
      if (status === 'NO_ORDER') query.andWhere('payment.id IS NULL');
      else if (status) query.andWhere('payment.status = :status', { status });
      const search = filters.search?.trim();
      if (search) {
        query.andWhere(
          new Brackets((match) => {
            match
              .where('application.applicationNumber LIKE :term')
              .orWhere(studentName + ' LIKE :term')
              .orWhere('payment.id = :search')
              .orWhere('payment.transactionId = :search');
          }),
          { search, term: '%' + search + '%' },
        );
      }

      const count = await query.clone().select('COUNT(*)', 'total').getRawOne();
      const items = await query
        .select('application.id', 'applicationId')
        .addSelect('application.applicationNumber', 'applicationNumber')
        .addSelect('application.isApplicationFeePaid', 'feePaid')
        .addSelect(subquery => subquery.select('COUNT(*)').from(ApplicationPayment, 'paidOrder')
          .where('paidOrder.applicationId = application.id')
          .andWhere('paidOrder.status = :confirmed', { confirmed: ApplicationPaymentStatus.PAID }), 'paidOrderCount')
        .addSelect(subquery => subquery.select('COUNT(*)').from(AdmissionPayment, 'admissionFee')
          .where('admissionFee.transactionId = payment.transactionId'), 'sharedReferenceCount')
        .addSelect(studentName, 'studentName')
        .addSelect(category, 'feeCategory')
        .addSelect('payment.isOec', 'isOec')
        .addSelect('payment.id', 'orderId')
        .addSelect('payment.transactionId', 'transactionId')
        .addSelect('payment.amountPaise', 'amountPaise')
        .addSelect("COALESCE(payment.status, 'NO_ORDER')", 'status')
        .addSelect('payment.createdAt', 'orderedAt')
        .addSelect('payment.paidAt', 'paidAt')
        .addSelect('payment.updatedAt', 'updatedAt')
        .orderBy('payment.createdAt', 'DESC')
        .addOrderBy('payment.id', 'DESC')
        .addOrderBy('application.id', 'DESC')
        .offset((page - 1) * pageSize)
        .limit(pageSize)
        .getRawMany();
      return { page, pageSize, total: Number(count.total), items, gatewayConfigured: !!this.gateway };
    });
  }
}
