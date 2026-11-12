import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
} from 'typeorm';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';

export enum QuotaValueType {
  FIXED_SEATS = 'FIXED_SEATS',   // e.g., 2 seats for Transgender
  PERCENTAGE = 'PERCENTAGE',     // e.g., 5% for PWBD
}

@Entity('global_statutory_quotas')
export class GlobalStatutoryQuota {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 100 })
  name!: string; // e.g., "Persons with Benchmark Disability (PWBD)"

  @Column({ type: 'varchar', length:50, unique: true })
  quotaCategory!: SeatQuotaCategory;

  @Column({ type: 'enum', enum: QuotaValueType })
  valueType!: QuotaValueType;

  /** Number of seats (if FIXED_SEATS) or % of sanctioned strength (if PERCENTAGE) */
  @Column({ type: 'decimal', precision: 5, scale: 2 })
  value!: number;

  /** Which college categories does this apply to? e.g. ['government', 'aided'] */
  @Column({ type: 'simple-json', nullable: true })
  applicableCollegeCategories!: CollegeCategory[] | null;

  // @Column({ default: true })
  // isSupernumerary!: boolean; // Always true for over-and-above seats

  @Column({ default: true })
  isActive!: boolean;

  @Column({ length: 10, default: '2025-2026' })
  academicYear!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date | null;
}