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

@Module({
  imports: [TypeOrmModule.forFeature([Admission]), ApplicantModule, RuleModule],
  controllers: [AdmissionDecisionController, AdmissionReportController],
  providers: [
    AdmissionDecisionService,
    ClaimRemovalService,
    AdmissionReportService,
  ],
  exports: [ClaimRemovalService],
})
export class AdmissionModule {}
