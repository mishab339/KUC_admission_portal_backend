import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  DeleteDateColumn,
} from 'typeorm';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';

@Entity('college_category_seat_distributions')
@Unique([
  'collegeCategory',
  'communityCategory',
  // 'courseCategory',
  // 'isWayanadDistrict',
  'academicYear',
])
export class CollegeCategorySeatDistribution {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 150 })
  name!: string; // e.g. "Aided - Backward Community Rule"

  @Column({ type: 'enum', enum: CollegeCategory })
  collegeCategory!: CollegeCategory;

  @Column({
    type: 'enum',
    enum: CollegeCommunityCategory,
    default: CollegeCommunityCategory.NOT_APPLICABLE,
  })
  communityCategory!: CollegeCommunityCategory;

  // @Column({
  //   type: 'enum',
  //   enum: CourseCategory,
  //   default: CourseCategory.AIDED,
  // })
  // courseCategory!: CourseCategory;

  // /** Wayanad has inverted SC (5%) & ST (15%) quotas as per Govt Order */
  // @Column({ default: false })
  // isWayanadDistrict!: boolean;

  // @Column({ default: false })
  // isMinority!: boolean; // Minority colleges are exempt from EWS (0%)

  // --- Percentage Breakdown (Must sum to 100.00%) ---
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  generalQuotaPercent!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 15.0 })
  scPercent!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 5.0 })
  stPercent!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  communityQuotaPercent!: number; // 10% in Forward, 20% in Backward Aided

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  managementQuotaPercent!: number; // 20% in Aided, 50% in Self-Finance

  // /** Breakdown for SEBC (Govt and Self-Finance Merit pools) */
  // @Column({ type: 'simple-json', nullable: true })
  // sebcSubQuotas!: {
  //   etb: number; // Ezhava/Thiyya/Billava
  //   mu: number; // Muslim
  //   obh: number; // Other Backward Hindu
  //   lc: number; // Latin Catholic
  //   obx: number; // Other Backward Christian
  // } | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  muPercent!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  etbPercent!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  obhPercent!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  lcPercent!: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  obxPercent!: number;

  /** EWS percentage (10% over-and-above for Non-Minority institutions) */
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 10.0 })
  ewsPercent!: number;

  @Column({ length: 10, default: '2025-2026' })
  academicYear!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date | null;
}
