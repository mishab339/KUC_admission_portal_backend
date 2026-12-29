import { AuditLogModule } from '@/modules/audit-logs/audit-log.module';
import { Module } from '@nestjs/common';
import { RankListGenerationModule } from '../rank-list-generation.module';
import {
  GeneralRankListGenerationProcessor,
  CategoryRankListGenerationProcessor,
} from './rank-list-queue.processor';

@Module({
  imports: [AuditLogModule, RankListGenerationModule],
  providers: [
    GeneralRankListGenerationProcessor,
    CategoryRankListGenerationProcessor,
  ],
})
export class RankListWorkerModule {}
