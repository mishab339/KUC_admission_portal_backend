import {
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource, EntityManager, In } from 'typeorm';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import { admissionsAreClosed, requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { Application } from '../entities/application.entity';
import {
  ApplicationPayment,
  ApplicationPaymentStatus,
} from '../entities/application-payment.entity';
import {
  isEditableDraft,
  lockApplication,
  requireApplicationWindow,
} from './application-state';
import { registrationCategory } from './submission.service';
import { UniversityPaymentGateway } from './university-payment-gateway';

@Injectable()
export class ApplicationPaymentService {
  constructor(
    private readonly database: DataSource,
    @Optional() private readonly gateway?: UniversityPaymentGateway,
  ) {}

  private async ownedApplication(
    manager: EntityManager,
    applicationId: string,
    userId: string,
  ) {
    const application = await lockApplication(manager, { id: applicationId });
    if (!userId || application.userId !== userId)
      throw new NotFoundException('Application not found');
    return application;
  }

  private async registrationFee(manager: EntityManager, applicationId: string) {
    const reservation = await manager.findOne(ApplicantReservation, {
      where: { applicationId },
      relations: { category: true },
    });
    if (!reservation?.category?.isActive) return null;
    const feeCategory = registrationCategory(reservation);
    const isOec = !!reservation.isOec;
    const amountPaise =
      this.gateway?.registrationFeePaise(feeCategory, isOec) ?? null;
    return { feeCategory, isOec, amountPaise };
  }

  private paymentDetails(payment: ApplicationPayment) {
    const {
      id,
      applicationId,
      feeCategory,
      status,
      amountPaise,
      transactionId,
      paidAt,
    } = payment;
    return {
      orderId: id,
      applicationId,
      feeCategory,
      status,
      amountPaise,
      currency: 'INR',
      transactionId,
      paidAt,
    };
  }

  status(applicationId: string, userId: string) {
    return this.database.transaction(async (manager) => {
      const application = await this.ownedApplication(
        manager,
        applicationId,
        userId,
      );
      const fee = await this.registrationFee(manager, applicationId);
      const latest = this.gateway
        ? await manager.findOne(ApplicationPayment, {
            where: { applicationId },
            order: { createdAt: 'DESC', id: 'DESC' },
          })
        : null;
      return {
        applicationId,
        applicationNumber: application.applicationNumber,
        feePaid: application.isApplicationFeePaid,
        feeCategory: application.isApplicationFeePaid
          ? application.feeCategory
          : (fee?.feeCategory ?? null),
        gatewayConfigured: !!this.gateway,
        currency: 'INR',
        amountPaise: application.isApplicationFeePaid
          ? (latest?.amountPaise ?? null)
          : (fee?.amountPaise ?? null),
        latestPayment: latest ? this.paymentDetails(latest) : null,
      };
    });
  }

  async start(applicationId: string, userId: string) {
    const gateway = this.gateway;
    if (!gateway)
      throw new ServiceUnavailableException(
        'University SBI payments are not configured',
      );
    const order = await this.database.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const application = await this.ownedApplication(
        manager,
        applicationId,
        userId,
      );
      if (application.isApplicationFeePaid || !isEditableDraft(application))
        throw new ConflictException('Only unpaid drafts can start payment');
      await requireApplicationWindow(manager, application.status);
      const fee = await this.registrationFee(manager, applicationId);
      if (!fee)
        throw new ConflictException(
          'Complete reservation details before payment',
        );
      const { amountPaise, feeCategory, isOec } = fee;
      if (!amountPaise || !Number.isSafeInteger(amountPaise) || amountPaise < 1)
        throw new ServiceUnavailableException(
          'Registration fee requires university confirmation',
        );
      let payment = await manager.findOneBy(ApplicationPayment, {
        applicationId,
        status: In([
          ApplicationPaymentStatus.PENDING,
          ApplicationPaymentStatus.REVIEW,
          ApplicationPaymentStatus.PAID,
        ]),
      });
      if (
        payment &&
        (payment.status !== ApplicationPaymentStatus.PENDING ||
          payment.feeCategory !== feeCategory ||
          payment.isOec !== isOec ||
          payment.amountPaise !== amountPaise)
      )
        throw new ConflictException(
          'Resolve the existing payment before starting another',
        );
      if (!payment)
        payment = await manager.save(ApplicationPayment, {
          applicationId,
          feeCategory,
          isOec,
          amountPaise,
          status: ApplicationPaymentStatus.PENDING,
        });
      return {
        orderId: payment.id,
        applicationNumber: application.applicationNumber,
        amountPaise,
        currency: 'INR' as const,
      };
    });
    const { redirectUrl } = await gateway.checkout(order);
    return { ...order, redirectUrl };
  }

  async verify(applicationId: string, orderId: string, userId: string) {
    if (!this.gateway)
      throw new ServiceUnavailableException(
        'University SBI payments are not configured',
      );
    if (!userId) throw new NotFoundException();
    const order = await this.database.manager.findOneBy(ApplicationPayment, {
      id: orderId,
      applicationId,
      application: { userId },
    });
    if (!order) throw new NotFoundException('Payment not found');
    if (order.status !== ApplicationPaymentStatus.PENDING)
      return this.paymentDetails(order);
    const result = await this.gateway.verify(orderId);
    if (result.orderId !== orderId)
      throw new ConflictException('Payment reference mismatch');
    return this.database.transaction(async (manager) => {
      const application = await this.ownedApplication(
        manager,
        applicationId,
        userId,
      );
      const payment = await manager.findOneOrFail(ApplicationPayment, {
        where: { id: orderId, applicationId },
        lock: { mode: 'pessimistic_write' },
      });
      if (payment.status !== ApplicationPaymentStatus.PENDING)
        return this.paymentDetails(payment);
      if (result.status === 'FAILED')
        payment.status = ApplicationPaymentStatus.FAILED;
      if (result.status === 'PAID') {
        const fee = await this.registrationFee(manager, applicationId);
        if (
          !result.transactionId?.trim() ||
          !Number.isFinite(result.paidAt?.getTime())
        )
          throw new ConflictException('Incomplete payment confirmation');
        payment.transactionId = result.transactionId;
        payment.paidAt = result.paidAt;
        if (
          (await admissionsAreClosed(manager)) ||
          application.isApplicationFeePaid ||
          !isEditableDraft(application) ||
          result.currency !== 'INR' ||
          result.amountPaise !== payment.amountPaise ||
          fee?.amountPaise !== payment.amountPaise ||
          fee.feeCategory !== payment.feeCategory ||
          fee.isOec !== payment.isOec
        ) {
          payment.status = ApplicationPaymentStatus.REVIEW;
        } else {
          payment.status = ApplicationPaymentStatus.PAID;
          await manager.update(Application, applicationId, {
            isApplicationFeePaid: true,
            feeCategory: payment.feeCategory,
          });
        }
      }
      await manager.save(payment);
      return this.paymentDetails(payment);
    });
  }
}
