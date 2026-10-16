import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
  Unique,
} from 'typeorm';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { RoundingStrategy } from '@/modules/seat-matrix/enums/rounding-strategy.enum';
import { District } from '@/modules/location/entities/district.entity';

/**
 * Stores the percentage-based seat distribution formula for each
 * (college_category × community_category × admission_year) combination.
 *
 * district_id is nullable:
 *   NULL  → applies to all districts (default/generic template)
 *   set   → district-specific override (e.g. Wayanad SC/ST swap)
 *
 * Resolution order in seat matrix generation:
 *   1. Look for a district-specific template first
 *   2. Fall back to the generic (district_id IS NULL) template
 *
 * All percentage columns represent the share of SANCTIONED seats.
 * Extra-numerary seats (EWS, PWBD) are computed OVER the sanctioned total.
 *
 * Constraint: open_pct + sc_pct + st_pct + (sebc total) + community_pct
 *             + management_pct must equal 100.00 for CAP-distributed seats.
 *             Management seats go directly to the management — not via CAP —
 *             but are still accounted for in the sanctioned total.
 */
@Entity('seat_quota_templates')
@Unique('UQ_seat_quota_template', [
  'admissionYear',
  'collegeCategory',
  'communityCategory',
  'districtId',
])
@Index('IDX_seat_quota_template_year_category', [
  'admissionYear',
  'collegeCategory',
  'communityCategory',
])
export class SeatQuotaTemplate {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // ── Identity ──────────────────────────────────────────────────────────────

  @Column({ name: 'admission_year', type: 'varchar', length: 10 })
  admissionYear!: string; // e.g. '2025-26'

  @Column({
    name: 'college_category',
    type: 'enum',
    enum: CollegeCategory,
  })
  collegeCategory!: CollegeCategory;

  @Column({
    name: 'community_category',
    type: 'enum',
    enum: CollegeCommunityCategory,
  })
  communityCategory!: CollegeCommunityCategory;

  /**
   * NULL  → generic template for all districts
   * set   → district-specific override (e.g. Wayanad)
   */
  @Column({ name: 'district_id', type: 'int', nullable: true, default: null })
  districtId!: number | null;

  @ManyToOne(() => District, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'district_id' })
  district!: District | null;

  /** Human-readable label shown in admin UI (e.g. "Aided – Backward Minority") */
  @Column({ type: 'varchar', length: 150 })
  label!: string;

  // ── Sanctioned seat percentages (must sum to 100 for CAP pool) ────────────

  /**
   * Open / Merit quota percentage.
   * Absorbs rounding residuals when strategy = FLOOR_OPEN_ABSORBS.
   */
  @Column({ name: 'open_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  openPct!: number;

  /** Scheduled Caste percentage. 15% normally; 5% in Wayanad. */
  @Column({ name: 'sc_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  scPct!: number;

  /** Scheduled Tribe percentage. 5% normally; 15% in Wayanad. */
  @Column({ name: 'st_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  stPct!: number;

  // ── SEBC sub-quota percentages ─────────────────────────────────────────────
  // Used only when the college type gets SEBC allocation (Govt + Govt Edu Inst + Soc).
  // For Aided colleges SEBC is 0 — community/management quotas replace it.

  /** Ezhava / Thiyya / Billava – 8% */
  @Column({ name: 'sebc_etb_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  sebcEtbPct!: number;

  /** Muslim – 7% */
  @Column({ name: 'sebc_mu_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  sebcMuPct!: number;

  /** Latin Catholic – 1% */
  @Column({ name: 'sebc_lc_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  sebcLcPct!: number;

  /** Other Backward Christian – 1% */
  @Column({ name: 'sebc_obx_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  sebcObxPct!: number;

  /** Other Backward Hindu – 3% */
  @Column({ name: 'sebc_obh_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  sebcObhPct!: number;

  // ── Community & Management quotas ─────────────────────────────────────────

  /**
   * Community quota percentage (0 for Govt; 10–20% for Aided colleges).
   * Filled by the college management from the community of the educational agency.
   */
  @Column({ name: 'community_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  communityPct!: number;

  /**
   * Management quota percentage (0 for Govt; 20% for Aided; 50% for Self-Finance).
   * Filled directly by management — NOT via CAP allotment.
   */
  @Column({ name: 'management_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  managementPct!: number;

  // ── Extra-numerary percentages (computed OVER sanctioned total) ────────────

  /**
   * EWS percentage computed over sanctioned seats (extra-numerary).
   * 10% for Govt and non-minority colleges; 0 for minority colleges.
   */
  @Column({ name: 'ews_pct', type: 'decimal', precision: 5, scale: 2, default: 0 })
  ewsPct!: number;

  /**
   * PWBD percentage computed over sanctioned seats (extra-numerary).
   * 5% for all colleges per Rights of Persons with Disabilities Act 2016.
   */
  @Column({ name: 'pwbd_pct', type: 'decimal', precision: 5, scale: 2, default: 5 })
  pwbdPct!: number;

  // ── Extra-numerary fixed seat counts (not percentage-based) ───────────────

  /**
   * Seats reserved for Transgender persons (fixed count, extra-numerary).
   * 2 for all affiliated Arts & Science colleges.
   */
  @Column({ name: 'transgender_seats', type: 'int', default: 2 })
  transgenderSeats!: number;

  /**
   * Seats reserved for Sports quota (fixed count, extra-numerary).
   * 2 per UG programme.
   */
  @Column({ name: 'sports_seats', type: 'int', default: 2 })
  sportsSeats!: number;

  /**
   * Seats reserved for Govt. Children's Home inmates (fixed, extra-numerary).
   * 1 per programme in Govt. and Aided colleges.
   */
  @Column({ name: 'govt_home_seats', type: 'int', default: 0 })
  govtHomeSeats!: number;

  // ── Rounding strategy ─────────────────────────────────────────────────────

  @Column({
    name: 'rounding_strategy',
    type: 'enum',
    enum: RoundingStrategy,
    default: RoundingStrategy.FLOOR_OPEN_ABSORBS,
  })
  roundingStrategy!: RoundingStrategy;

  // ── Soft control ──────────────────────────────────────────────────────────

  /**
   * Only one active template per (year × collegeCategory × communityCategory × district).
   * Deactivate old templates before activating a new one for the same combination.
   */
  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  // ── Audit ─────────────────────────────────────────────────────────────────

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy!: string | null;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
