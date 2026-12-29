import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Application } from './application.entity';
import { FeeCategory } from '../enum/fee-category.enum';

export enum ApplicationPaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  REVIEW = 'REVIEW',
}

@Entity('application_payments')
@Index(['applicationId', 'status'])
export class ApplicationPayment {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId!: string;
  @ManyToOne(() => Application, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;
  @Column({ name: 'fee_category', type: 'varchar', length: 50 })
  feeCategory!: FeeCategory;
  @Column({ name: 'is_oec' }) isOec!: boolean;
  @Column({ name: 'amount_paise', type: 'int', unsigned: true })
  amountPaise!: number;
  @Column({
    type: 'varchar',
    length: 16,
    default: ApplicationPaymentStatus.PENDING,
  })
  status!: ApplicationPaymentStatus;
  @Column({
    name: 'transaction_id',
    type: 'varchar',
    length: 128,
    nullable: true,
    unique: true,
  })
  transactionId!: string | null;
  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt!: Date | null;
  @CreateDateColumn({ name: 'created_at' }) createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt!: Date;
}
