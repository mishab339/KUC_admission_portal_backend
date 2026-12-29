import { CollegeQuotaController } from './controller/college-quota.controller';
import { CollegeQuotaService } from './services/college-quota.service';
import { CollegeQuotaList } from './entities/college-quota-list.entity';
import { Module } from '@nestjs/common';
import { ApplicantModule } from '@/modules/applicant/applicant.module';
import RuleModule from '@/modules/rules/rule.module';
import { AdmissionDecisionController } from './controller/admission-decision.controller';
import { AdmissionDecisionService } from './services/admission-decision.service';
import { ClaimRemovalService } from './services/claim-removal.service';

import { AdmissionReportController } from './controller/admission-report.controller';
import { AdmissionReportService } from './services/admission-report.service';

import { TypeOrmModule } from '@nestjs/typeorm';
import { Admission } from './entities/admission.entity';

import { WithdrawalRequest } from './entities/withdrawal-request.entity';
@Module({
  imports: [TypeOrmModule.forFeature([Admission,WithdrawalRequest,CollegeQuotaList]), ApplicantModule, RuleModule],
  controllers: [CollegeQuotaController, AdmissionDecisionController, AdmissionReportController],
  providers: [
    CollegeQuotaService,
    AdmissionDecisionService,
    ClaimRemovalService,
    AdmissionReportService,
  ],
  exports: [ClaimRemovalService],
})
export class AdmissionModule {}
