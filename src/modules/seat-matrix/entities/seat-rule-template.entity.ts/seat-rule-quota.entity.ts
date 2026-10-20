import { SeatRuleTemplateEntity } from '@/modules/seat-matrix/entities/seat-rule-template.entity.ts/seat-rule-template.entity.ts';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum QuotaAllocationType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
}

@Entity('seat_rule_quotas')
export class SeatRuleQuota {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'rule_template_id', type: 'uuid' })
  @Index()
  ruleTemplateId!: string;

  @ManyToOne(() => SeatRuleTemplateEntity, (rule) => rule.quotas, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'rule_template_id' })
  ruleTemplate!: SeatRuleTemplateEntity;

  @Column({ type: 'enum', enum: SeatQuotaCategory })
  quotaCategory!: SeatQuotaCategory;

  @Column({
    type: 'enum',
    enum: QuotaAllocationType,
    default: QuotaAllocationType.PERCENTAGE,
  })
  allocationType!: QuotaAllocationType;

  /** Percentage value (e.g., 60.00 for Open Quota, 8.00 for ETB, etc.) */
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  percentage!: number;

  /** Fixed seats count (e.g., 2 for Sports, 2 for Transgender, 1 for Children's Home) */
  @Column({ type: 'int', default: 0 })
  fixedCount!: number;

  /** True if seat is created over and above sanctioned intake (e.g., EWS, PWBD, Sports) */
  @Column({ type: 'boolean', default: false })
  isSupernumerary!: boolean;

  /** True if filled via Centralized Allotment Process (CAP) */
  @Column({ type: 'boolean', default: true })
  isCapSeat!: boolean;

  @Column({ type: 'int', default: 0 })
  displayOrder!: number;
}
