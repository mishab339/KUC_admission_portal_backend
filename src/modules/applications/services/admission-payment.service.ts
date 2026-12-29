import {
  Injectable,
  Optional,
  ConflictException,
  ServiceUnavailableException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, Not } from 'typeorm';
import {
  AdmissionPayment,
  AdmissionPaymentStatus as Status,
} from '@/modules/admission/entities/admission-payment.entity';
import {
  Admission,
  AdmissionStatus,
} from '@/modules/admission/entities/admission.entity';
import { lockAdmissionAccount } from '@/modules/admission/services/record-admission';
import { Application } from '../entities/application.entity';
import { UniversityPaymentGateway } from './university-payment-gateway';

@Injectable()
export class AdmissionPaymentService {
  constructor(
    private readonly database: DataSource,
    @Optional() private readonly gateway?: UniversityPaymentGateway,
  ) {}

  async status(userId: string) {
    if (!userId) throw new NotFoundException();
    const fee = await this.database.manager.findOneBy(AdmissionPayment, {
      userId,
      status: Not(Status.FAILED),
    });
    return { paid: fee?.status === Status.PAID, fee };
  }

  async start(userId: string) {
    if (!userId) throw new NotFoundException();
    const gateway = this.gateway;
    if (!gateway?.admissionFeePaise)
      throw new ServiceUnavailableException(
        'Admission fee collection is not configured',
      );
    const order = await this.database.transaction(async (manager) => {
      await lockAdmissionAccount(manager, userId);
      const active = await manager.findOne(Admission, {
        where: { userId, status: AdmissionStatus.ACTIVE },
        lock: { mode: 'pessimistic_write' },
      });
      if (!active)
        throw new ConflictException('An active admission is required');
      const payment = await manager.findOne(AdmissionPayment, {
        where: { userId, status: Not(Status.FAILED) },
        lock: { mode: 'pessimistic_write' },
      });
      if (!payment || ![Status.DUE, Status.PENDING].includes(payment.status))
        throw new ConflictException('No admission fee is awaiting payment');
      const application = await manager.findOneByOrFail(Application, {
        id: payment.applicationId,
        userId,
      });
      const amountPaise =
        payment.amountPaise ?? gateway.admissionFeePaise?.(userId);
      if (
        !amountPaise ||
        !Number.isSafeInteger(amountPaise) ||
        amountPaise < 1 ||
        amountPaise > 4294967295
      )
        throw new ServiceUnavailableException(
          'University admission fee not configured',
        );
      if (payment.status === Status.DUE) {
        payment.amountPaise = amountPaise;
        payment.status = Status.PENDING;
        await manager.save(payment);
      }
      return {
        orderId: payment.id,
        amountPaise,
        applicationNumber: application.applicationNumber,
        currency: 'INR' as const,
        purpose: 'ADMISSION' as const,
      };
    });
    const { redirectUrl } = await gateway.checkout(order);
    return { ...order, redirectUrl };
  }

  async verify(userId: string, orderId: string) {
    if (!userId) throw new NotFoundException();
    const order = await this.database.manager.findOneBy(AdmissionPayment, {
      userId,
      id: orderId,
    });
    if (!order) throw new NotFoundException('Unknown fee order');
    if (order.status !== Status.PENDING) return order;
    if (!this.gateway?.admissionFeePaise)
      throw new ServiceUnavailableException('Admission gateway unavailable');
    const confirmation = await this.gateway.verify(orderId);
    if (confirmation.orderId !== orderId)
      throw new ConflictException('Wrong payment reference');
    return this.database.transaction(async (manager) => {
      await lockAdmissionAccount(manager, userId);
      const payment = await manager.findOneOrFail(AdmissionPayment, {
        where: { id: orderId, userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        payment.status !== Status.PENDING ||
        confirmation.status === 'PENDING'
      )
        return payment;
      if (confirmation.status === 'FAILED') {
        payment.status = Status.FAILED;
        await manager.save(payment);
        await manager.insert(AdmissionPayment, {
          userId,
          applicationId: payment.applicationId,
          allotmentId: payment.allotmentId,
          status: Status.DUE,
        });
        return payment;
      }
      if (confirmation.status !== 'PAID')
        throw new ConflictException('Unexpected gateway status');
      const reference = confirmation.transactionId?.trim();
      const validDate =
        confirmation.paidAt instanceof Date &&
        Number.isFinite(confirmation.paidAt.getTime());
      payment.transactionId =
        reference && reference.length <= 128 ? reference : null;
      payment.paidAt = validDate ? confirmation.paidAt : null;
      payment.status =
        payment.transactionId &&
        validDate &&
        confirmation.currency === 'INR' &&
        payment.amountPaise === confirmation.amountPaise
          ? Status.PAID
          : Status.REVIEW;
      return manager.save(payment);
    });
  }
}
