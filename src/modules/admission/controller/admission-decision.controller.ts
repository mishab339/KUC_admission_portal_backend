import { SubmitDecisionDto } from '@/modules/admission/dto/create-admission.dto';
import { AdmissionDecisionService } from '@/modules/admission/services/admission-decision.service';
import { Body, Controller, Param, Post } from '@nestjs/common';

@Controller('admission')
export class AdmissionDecisionController {
  constructor(
    private readonly admissionDecisionService: AdmissionDecisionService,
  ) {}

  /**
   * Student submits Temporary or Permanent Admission during reporting window
   */

  @Post('rounds/:roundId/applications/:applicationId/decision')
  async submitDecision(
    @Param('roundId') roundId: string,
    @Param('applicationId') applicationId: string,
    @Body() dto: SubmitDecisionDto,
  ) {
    return this.admissionDecisionService.submitAdmissionDecision(
      applicationId,
      roundId,
      dto.decision,
      dto.feeTransactionId,
    );
  }
}
