import { AuditLogModule } from '@/modules/audit-logs/audit-log.module';
import { Module } from '@nestjs/common';
import { AllotmentModule } from '../allotment.module';
import { AllotmentProcessor } from './allotment.processor';

@Module({
  imports: [AuditLogModule, AllotmentModule],
  providers: [AllotmentProcessor],
})
export class AllotmentWorkerModule {}
