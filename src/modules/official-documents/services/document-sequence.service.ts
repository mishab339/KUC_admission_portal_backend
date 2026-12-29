import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { DocumentSequence } from '@/modules/official-documents/entities/document-sequence.entity';

@Injectable()
export class DocumentSequenceService {
  /**
   * Atomically increments and returns the next sequence number for a given scopeKey.
   * Must be called inside an active TypeORM transaction.
   */
  async nextValue(scopeKey: string, manager: EntityManager): Promise<number> {
    let seq = await manager.findOne(DocumentSequence, {
      where: { scopeKey },
      lock: { mode: 'pessimistic_write' },
    });

    if (!seq) {
      seq = manager.create(DocumentSequence, {
        scopeKey,
        lastValue: 0,
      });
      await manager.save(DocumentSequence, seq);
      seq = await manager.findOneOrFail(DocumentSequence, {
        where: { scopeKey },
        lock: { mode: 'pessimistic_write' },
      });
    }

    seq.lastValue += 1;
    await manager.save(DocumentSequence, seq);
    return seq.lastValue;
  }

  formatSerial(prefix: string, year: number, seq: number, code?: string): string {
    const padded = String(seq).padStart(6, '0');
    return code ? `${prefix}/${year}/${code}/${padded}` : `${prefix}/${year}/${padded}`;
  }
}
