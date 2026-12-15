import { AdmissionDecisionType } from '@/modules/admission/services/admission-decision.service';

export class CreateAdmissionDto {}

export class SubmitDecisionDto {
  decision!: AdmissionDecisionType; // 'TEMPORARY' or 'PERMANENT'
  feeTransactionId!: string;
}
