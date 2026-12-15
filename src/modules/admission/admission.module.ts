import { AdmissionDecisionController } from '@/modules/admission/controller/admission-decision.controller';
import { AdmissionController } from '@/modules/admission/controller/admission.controller';
import { AdmissionDecisionService } from '@/modules/admission/services/admission-decision.service';
import { AdmissionService } from '@/modules/admission/services/admission.service';
import { Module } from '@nestjs/common';

@Module({
  controllers: [AdmissionController, AdmissionDecisionController],
  providers: [AdmissionService, AdmissionDecisionService],
})
export class AdmissionModule {}
