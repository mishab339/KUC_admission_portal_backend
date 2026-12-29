import { FeeCategory } from '../enum/fee-category.enum';

// Internal interface. The university adapter translates SBI's fields and verifies its response.
export abstract class UniversityPaymentGateway {
  admissionFeePaise?(userId: string): number | null;
  abstract registrationFeePaise(
    category: FeeCategory,
    isOec: boolean,
  ): number | null;
  // Reusing an order ID must resume the same checkout, never charge twice.
  abstract checkout(order: {
    purpose?: 'ADMISSION';
    orderId: string;
    applicationNumber: string;
    amountPaise: number;
    currency: 'INR';
  }): Promise<{ redirectUrl: string }>;
  // Only a definitive unsuccessful payment may return FAILED. Timeouts stay pending.
  abstract verify(
    orderId: string,
  ): Promise<
    | { orderId: string; status: 'PENDING' | 'FAILED' }
    | {
        orderId: string;
        status: 'PAID';
        transactionId: string;
        amountPaise: number;
        currency: string;
        paidAt: Date;
      }
  >;
}
