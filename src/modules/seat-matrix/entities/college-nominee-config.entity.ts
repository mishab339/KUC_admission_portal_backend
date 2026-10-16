import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { College } from '@/modules/colleges/entities/college.entity';

/**
 * Stores which special / nominee extra-numerary quotas apply to a specific
 * college for a given admission year.
 *
 * These quotas are created OVER AND ABOVE the sanctioned seat strength.
 * They are not derived from the formula template — they are college-specific
 * based on geography, government orders, or linguistic minority status.
 *
 * Admin configures this once per college per admission year.
 * The seat matrix generation service reads this to add extra-numerary seats
 * on top of the template-computed sanctioned distribution.
 *
 * Sources (FYUGP Prospectus 2025-26):
 *   Clause 4.1.2  — PWBD        (+5% over sanctioned)
 *   Clause 4.1.3  — Transgender (+2 fixed)
 *   Clause 4.1.4  — Govt Home   (+1 fixed, Govt & Aided only)
 *   Clause 4.1.5  — Sports      (+2 fixed)
 *   Clause 4.1.6i — Lakshadweep (+1 per programme)
 *   Clause 4.1.6ii — Kashmiri Migrants (relaxation, not extra seats)
 *   Clause 4.1.6iii — J&K       (+2 per programme)
 *   Clause 4.1.6iv — Andaman    (+1 per programme)
 *   Clause 4.1.6v  — KLM        (+5% in specific Govt colleges)
 *   Clause 4.1.6vi — ULM        (+2% in Govt Brennen College only)
 *   Clause 4.1.6viii — Manipur  (+10% extra numerary)
 *   Clause 4.1.5vii — Armed Forces (additional seats as required)
 */
@Entity('college_nominee_configs')
@Unique('UQ_college_nominee_config', ['collegeId', 'admissionYear'])
@Index('IDX_college_nominee_config_college', ['collegeId'])
export class CollegeNomineeConfig {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  // ── Identity ──────────────────────────────────────────────────────────────

  @Column({ name: 'college_id', type: 'uuid' })
  collegeId!: string;

  @ManyToOne(() => College, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'college_id' })
  college!: College;

  @Column({ name: 'admission_year', type: 'varchar', length: 10 })
  admissionYear!: string; // e.g. '2025-26'

  // ── PWBD (Persons with Benchmark Disability) ──────────────────────────────
  // Extra-numerary. Default TRUE for all colleges.

  @Column({ name: 'has_pwbd', default: true })
  hasPwbd!: boolean;

  /**
   * Percentage of sanctioned seats to create as PWBD extra-numerary seats.
   * Default 5% per Rights of Persons with Disabilities Act 2016.
   * Stored here so it can be overridden per college if a future GO changes it.
   */
  @Column({ name: 'pwbd_pct', type: 'decimal', precision: 5, scale: 2, default: 5.0 })
  pwbdPct!: number;

  // ── Transgender ───────────────────────────────────────────────────────────
  // Extra-numerary. 2 fixed seats. All affiliated Arts & Science colleges.

  @Column({ name: 'has_transgender', default: true })
  hasTransgender!: boolean;

  @Column({ name: 'transgender_seats', type: 'int', default: 2 })
  transgenderSeats!: number;

  // ── Govt. Children's Home ─────────────────────────────────────────────────
  // Extra-numerary. 1 fixed seat. Govt. and Aided colleges only.

  @Column({ name: 'has_govt_home', default: false })
  hasGovtHome!: boolean;

  @Column({ name: 'govt_home_seats', type: 'int', default: 1 })
  govtHomeSeats!: number;

  // ── Sports ────────────────────────────────────────────────────────────────
  // Extra-numerary. 2 fixed seats per UG programme. All colleges.

  @Column({ name: 'has_sports', default: true })
  hasSports!: boolean;

  @Column({ name: 'sports_seats', type: 'int', default: 2 })
  sportsSeats!: number;

  // ── Lakshadweep ───────────────────────────────────────────────────────────
  // Extra-numerary. +1 seat per programme wherever necessary.
  // Filled exclusively by students sponsored by Union Territory of Lakshadweep.

  @Column({ name: 'has_lakshadweep', default: false })
  hasLakshadweep!: boolean;

  @Column({ name: 'lakshadweep_seats', type: 'int', default: 1 })
  lakshadweepSeats!: number;

  // ── Jammu & Kashmir ───────────────────────────────────────────────────────
  // Extra-numerary. +2 seats per programme wherever necessary.

  @Column({ name: 'has_jk', default: false })
  hasJk!: boolean;

  @Column({ name: 'jk_seats', type: 'int', default: 2 })
  jkSeats!: number;

  // ── Andaman & Nicobar Islands ─────────────────────────────────────────────
  // Extra-numerary. +1 seat per programme wherever necessary.

  @Column({ name: 'has_andaman', default: false })
  hasAndaman!: boolean;

  @Column({ name: 'andaman_seats', type: 'int', default: 1 })
  andamanSeats!: number;

  // ── Kannada Linguistic Minority (KLM) ─────────────────────────────────────
  // Extra-numerary. +5% of sanctioned seats.
  // Only applicable to:
  //   - Govt. College Manjeswaram
  //   - Govt. College Kasaragod

  @Column({ name: 'has_klm', default: false })
  hasKlm!: boolean;

  @Column({ name: 'klm_pct', type: 'decimal', precision: 5, scale: 2, default: 5.0 })
  klmPct!: number;

  // ── Urdu Linguistic Minority (ULM) ────────────────────────────────────────
  // Extra-numerary. +2% of sanctioned seats.
  // Only applicable to:
  //   - Govt. Brennen College, Thalassery

  @Column({ name: 'has_ulm', default: false })
  hasUlm!: boolean;

  @Column({ name: 'ulm_pct', type: 'decimal', precision: 5, scale: 2, default: 2.0 })
  ulmPct!: number;

  // ── Strife-hit students from Manipur & other states ───────────────────────
  // Extra-numerary. +10% of sanctioned seats per programme wherever necessary.

  @Column({ name: 'has_manipur', default: false })
  hasManipurStrife!: boolean;

  @Column({ name: 'manipur_pct', type: 'decimal', precision: 5, scale: 2, default: 10.0 })
  manipurPct!: number;

  // ── Widows / Wards of Armed Forces Personnel ──────────────────────────────
  // Extra-numerary. Seats created as and when required.
  // Applicable only to Army / Navy / Airforce (not paramilitary / CAPF etc.)

  @Column({ name: 'has_armed_forces', default: false })
  hasArmedForces!: boolean;

  @Column({ name: 'armed_forces_seats', type: 'int', default: 0 })
  armedForcesSeats!: number;

  // ── Kashmiri Migrants / Pandits ───────────────────────────────────────────
  // Not extra seats — these are relaxations applied during candidate evaluation.
  // Stored here for completeness so the allotment engine knows which colleges
  // honour these relaxations without hardcoding.

  /** Relaxation in cut-off percentage (up to 10%) for Kashmiri migrants. */
  @Column({
    name: 'kashmiri_cutoff_relaxation_pct',
    type: 'decimal',
    precision: 5,
    scale: 2,
    default: 10.0,
  })
  kashmiriCutoffRelaxationPct!: number;

  /** Increase in intake capacity (up to 5% course-wise) for Kashmiri migrants. */
  @Column({
    name: 'kashmiri_intake_increase_pct',
    type: 'decimal',
    precision: 5,
    scale: 2,
    default: 5.0,
  })
  kashmiriIntakeIncreasePct!: number;

  @Column({ name: 'has_kashmiri_migrant', default: false })
  hasKashmiriMigrant!: boolean;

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
