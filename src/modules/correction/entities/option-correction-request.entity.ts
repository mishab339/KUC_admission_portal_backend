
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';

import { Application } from '@/modules/applications/entities/application.entity';
import {
  OptionChangeStatus,
  OptionRequestStatus,
} from '@/modules/correction/enums/option-correction-request.enum';

@Entity('option_change_requests')
@Index('IDX_option_req_app_status', ['applicationId', 'status'])
@Index('IDX_option_req_ticket', ['ticketNumber'], { unique: true })
export class OptionChangeRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'ticket_number', type: 'varchar', length: 35, unique: true })
  ticketNumber!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({
    type: 'enum',
    enum: OptionRequestStatus,
    default: OptionRequestStatus.PENDING_ADMIN_APPROVAL,
  })
  status!: OptionRequestStatus;

  @Column({ name: 'is_correction_fee_paid', type: 'boolean', default: false })
  isCorrectionFeePaid!: boolean;

  @Column({ name: 'correction_fee_payment_id', type: 'varchar', length: 100 })
  correctionFeePaymentId!: string;

  @Column({ name: 'original_options_snapshot', type: 'json' })
  originalOptionsSnapshot!: Record<string, any>[];

  @Column({ name: 'reason_for_change', type: 'text', nullable: true })
  reasonForChange!: string | null;

  @Column({
    name: 'admin_rejection_reason',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  adminRejectionReason!: string | null;

  @Column({ name: 'approved_by_admin_id', type: 'uuid', nullable: true })
  approvedBy!: string | null;

  @Column({ name: 'approved_at', type: 'timestamp', nullable: true })
  approvedAt!: Date | null;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt!: Date;
}
