import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  DocumentAuditAction,
  OfficialDocumentAudit,
  OfficialDocumentType,
} from '@/modules/official-documents/entities/official-document-audit.entity';

@Injectable()
export class OfficialDocumentAuditService {
  constructor(
    @InjectRepository(OfficialDocumentAudit)
    private readonly auditRepo: Repository<OfficialDocumentAudit>,
  ) {}

  async log(
    params: {
      documentType: OfficialDocumentType;
      documentId: string;
      serialNumber: string;
      action: DocumentAuditAction;
      actorId: string | null;
      metadata?: Record<string, unknown> | null;
    },
    manager?: EntityManager,
  ): Promise<OfficialDocumentAudit> {
    const repo = manager
      ? manager.getRepository(OfficialDocumentAudit)
      : this.auditRepo;

    const record = repo.create({
      documentType: params.documentType,
      documentId: params.documentId,
      serialNumber: params.serialNumber,
      action: params.action,
      actorId: params.actorId,
      metadata: params.metadata ?? null,
    });
    return repo.save(record);
  }
}
