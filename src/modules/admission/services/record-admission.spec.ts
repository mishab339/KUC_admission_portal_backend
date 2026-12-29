import { DataSource, EntityManager } from 'typeorm';
import { ConflictException } from '@nestjs/common';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { AdmissionPaymentService } from '@/modules/applications/services/admission-payment.service';
import { AdmissionStatus, AdmissionType } from '../entities/admission.entity';
import { recordAdmission } from './record-admission';

const seat = {
  id: 'seat',
  applicationId: 'app',
  status: AllotmentStatus.ALLOTTED,
  application: { userId: 'student', applicationNumber: '100' },
} as Allotment;

function storage() {
  const manager = {
    findOneOrFail: jest.fn(),
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    findOneByOrFail: jest.fn(),
    create: jest.fn((_, row) => ({ ...row, id: 'enrolment' })),
    save: jest.fn((entity, row) => row ?? entity),
    insert: jest.fn(),
  };
  return {
    manager,
    transaction: (work: (m: typeof manager) => unknown) => work(manager),
  };
}

it('converts the same temporary admission and keeps the original fee and admission date', async () => {
  const { manager } = storage();
  const initialDate = new Date(1000);
  const temporary = await recordAdmission(
    manager as unknown as EntityManager,
    seat,
    false,
    initialDate,
  );
  expect(temporary).toMatchObject({
    userId: 'student',
    admissionNumber: null,
    admissionType: AdmissionType.TEMPORARY,
  });
  expect(manager.insert).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ userId: 'student', status: 'DUE' }),
  );
  manager.findOne
    .mockResolvedValueOnce(temporary)
    .mockResolvedValueOnce({ status: 'PAID' });
  const confirmed = await recordAdmission(
    manager as unknown as EntityManager,
    { ...seat, status: AllotmentStatus.TEMPORARY_ADMITTED },
    true,
    new Date(2000),
  );
  expect(confirmed).toMatchObject({
    id: 'enrolment',
    admissionDate: initialDate,
    admissionType: AdmissionType.PERMANENT,
    admissionNumber: 'UG-100',
  });
  expect(manager.insert).toHaveBeenCalledTimes(1);
});
it.each([AdmissionStatus.ACTIVE, AdmissionStatus.WITHDRAWAL_REQUESTED])(
  'blocks a second application while %s',
  async (status) => {
    const { manager } = storage();
    manager.findOne.mockResolvedValueOnce({ status, allotmentId: 'other' });
    await expect(
      recordAdmission(
        manager as unknown as EntityManager,
        seat,
        true,
        new Date(),
      ),
    ).rejects.toThrow(ConflictException);
    expect(manager.save).not.toHaveBeenCalled();
  },
);
it('uses a prior payment from another application', async () => {
  const { manager } = storage();
  manager.findOne
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ status: 'PAID', applicationId: 'other' });
  await recordAdmission(
    manager as unknown as EntityManager,
    seat,
    true,
    new Date(),
  );
  expect(manager.insert).not.toHaveBeenCalled();
});
it.each([
  ['FAILED', 'FAILED'],
  ['PAID', 'PAID'],
  ['MISMATCH', 'REVIEW'],
])(
  'handles %s confirmations and repeat verification',
  async (outcome, expected) => {
    const database = storage();
    const order = {
      id: 'order',
      userId: 'student',
      status: 'PENDING',
      amountPaise: 5000,
    };
    database.manager.findOneBy.mockResolvedValue(order);
    database.manager.findOneOrFail.mockResolvedValue(order);
    const verify = jest
      .fn()
      .mockResolvedValue({
        orderId: 'order',
        transactionId: 'bank',
        currency: 'INR',
        paidAt: new Date(),
        amountPaise: outcome === 'MISMATCH' ? 100 : 5000,
        status: outcome === 'FAILED' ? 'FAILED' : 'PAID',
      });
    const payments = new AdmissionPaymentService(
      database as unknown as DataSource,
      {
        admissionFeePaise: () => 5000,
        registrationFeePaise: () => null,
        verify,
        checkout: jest.fn(),
      },
    );
    await payments.verify('student', 'order');
    await payments.verify('student', 'order');
    expect(order.status).toBe(expected);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(database.manager.insert).toHaveBeenCalledTimes(
      outcome === 'FAILED' ? 1 : 0,
    );
  },
);
