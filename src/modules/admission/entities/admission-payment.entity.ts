import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum AdmissionPaymentStatus {
  DUE = 'DUE',
  PENDING = 'PENDING',
  PAID = 'PAID',
  REVIEW = 'REVIEW',
  FAILED = 'FAILED',
}

@Entity({ name: 'admission_payments', synchronize: false })
export class AdmissionPayment {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId!: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId!: string;
  @Column({ name: 'allotment_id', type: 'uuid' }) allotmentId!: string;
  @Column({ name: 'amount_paise', type: 'int', unsigned: true, nullable: true })
  amountPaise!: number | null;
  @Column({ type: 'varchar', length: 16 }) status!: AdmissionPaymentStatus;
  @Column({
    name: 'transaction_id',
    type: 'varchar',
    length: 128,
    unique: true,
    nullable: true,
  })
  transactionId!: string | null;
  @Column({ name: 'paid_at', type: 'datetime', nullable: true })
  paidAt!: Date | null;
  @CreateDateColumn({ name: 'created_at' }) createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt!: Date;
}
