import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
  EntityManager,
} from 'typeorm';

@Entity({ name: 'withdrawal_requests', synchronize: false })
export class WithdrawalRequest {
  @PrimaryColumn({ type: 'uuid' }) id!: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId!: string;
  @Column({ name: 'original_allotment_id', type: 'uuid' })
  originalAllotmentId!: string;
  @Column({ name: 'allotment_id', type: 'uuid' }) allotmentId!: string;
  @Column({ name: 'admission_id', type: 'uuid', nullable: true }) admissionId!:
    string | null;
  @Column({ type: 'varchar', length: 24 }) status!:
    'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
  @Column({ type: 'varchar', length: 1000 }) reason!: string;
  @Column({ name: 'requested_by', type: 'uuid' }) requestedBy!: string;
  @Column({ name: 'requested_at', type: 'datetime', precision: 3 })
  requestedAt!: Date;
  @Column({ name: 'reviewed_by', type: 'uuid', nullable: true }) reviewedBy!:
    string | null;
  @Column({
    name: 'reviewed_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  reviewedAt!: Date | null;
  @Column({ type: 'varchar', length: 1000, nullable: true }) remarks!:
    string | null;
  @Column({ name: 'dues_cleared', type: 'boolean', nullable: true })
  duesCleared!: boolean | null;
  @CreateDateColumn({ name: 'created_at' }) createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt!: Date;
}

export function pendingWithdrawal(manager: EntityManager, allotmentId: string) {
  return manager.findOne(WithdrawalRequest, {
    where: { allotmentId, status: 'PENDING' },
    lock: { mode: 'pessimistic_write' },
  });
}
