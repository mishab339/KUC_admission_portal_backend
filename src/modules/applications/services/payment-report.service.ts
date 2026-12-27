import { Injectable, Optional } from '@nestjs/common';
import { Brackets, DataSource } from 'typeorm';
import { Application } from '../entities/application.entity';
import { ApplicationPayment } from '../entities/application-payment.entity';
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
      return { page, pageSize, total: Number(count.total), items };
    });
  }
}
