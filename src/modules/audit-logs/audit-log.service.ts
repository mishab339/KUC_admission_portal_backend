import { Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditLog } from './audit-log.entity';

type AuditEntry = Omit<AuditLog, 'id' | 'createdAt'>;

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);
  private lastWriteFailure: Date | null = null;

  constructor(private readonly database: DataSource) {}

  async record(entry: AuditEntry) {
    try {
      await this.database.getRepository(AuditLog).insert(entry);
    } catch {
      this.lastWriteFailure = new Date();
      this.logger.error('Audit write failed for ' + entry.module + ' / ' + entry.action);
    }
  }

  workerAttempt(module: string, action: string, actorId: string | null, targetId: string, outcome: 'success' | 'failed') {
    return this.record({
      module, action, actorId, targetId, outcome, role: 'worker', ipAddress: null, statusCode: null,
    });
  }

  async list(page: number, search?: string, outcome?: AuditLog['outcome']) {
    const query = this.database.getRepository(AuditLog).createQueryBuilder('audit');
    if (outcome) query.andWhere('audit.outcome = :outcome', { outcome });
    if (search?.trim()) {
      const fields = ['actorId', 'role', 'module', 'action', 'targetId', 'ipAddress', 'createdAt'];
      query.andWhere('(' + fields.map(field => 'audit.' + field + ' LIKE :search').join(' OR ') + ')',
        { search: '%' + search.trim() + '%' });
    }
    const limit = 20;
    const [items, total] = await query.orderBy('audit.createdAt', 'DESC')
      .addOrderBy('audit.id', 'DESC').skip((page - 1) * limit).take(limit).getManyAndCount();
    return { items, total, totalPages: Math.ceil(total / limit), lastWriteFailure: this.lastWriteFailure };
  }
}
