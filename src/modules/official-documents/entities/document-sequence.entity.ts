import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Atomic sequence counter per scope (e.g. "TC:2026:<collegeId>", "AM:2026", "DM:2026").
 * Incremented inside a DB transaction using a pessimistic_write lock.
 */
@Entity('document_sequences')
export class DocumentSequence {
  @PrimaryColumn({ name: 'scope_key', type: 'varchar', length: 120 })
  scopeKey!: string;

  @Column({ name: 'last_value', type: 'int', default: 0 })
  lastValue!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
