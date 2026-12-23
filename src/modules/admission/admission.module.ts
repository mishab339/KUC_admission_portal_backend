import { Module } from '@nestjs/common';
import { ApplicantModule } from '@/modules/applicant/applicant.module';
import RuleModule from '@/modules/rules/rule.module';
import { AdmissionDecisionController } from './controller/admission-decision.controller';
import { AdmissionDecisionService } from './services/admission-decision.service';
import { ClaimRemovalService } from './services/claim-removal.service';

@Module({
  imports: [ApplicantModule, RuleModule],
  controllers: [AdmissionDecisionController],
  providers: [AdmissionDecisionService, ClaimRemovalService],
  exports: [ClaimRemovalService],
})
export class AdmissionModule {}
