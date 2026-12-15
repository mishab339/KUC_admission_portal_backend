import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  Index,
  ManyToOne,
  Unique,
  OneToOne,
} from 'typeorm';
import { SeatMatrix } from '@/modules/seat-matrix/entities/seat-matrix.entity';
import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';
import { boolean } from 'joi';

/**
 * Live vacancy tracker for a published SeatMatrix.
 *
 * One row per SeatMatrix. Created automatically when a SeatMatrix is
 * published — initialized by copying all seat counts from the matrix.
 *
 * During allotment:
 *   - The allotment engine decrements the relevant *_available columns
 *     as candidates are allotted seats.
 *   - Row-level pessimistic locking (SELECT ... FOR UPDATE) is used on
 *     this row during each allotment operation to prevent race conditions.
 *
 * Post-round seat conversion cascade:
 *   After each allotment round the conversion engine runs the prospectus
 *   cascade (SC ↔ ST swap, SEBC → Open etc.) and records each conversion
 *   in the conversion_log JSON column for full auditability.
 *
 * Invariant:
 *   For every quota X:
 *     x_available + x_allotted = x_total  (from SeatMatrix)
 *
 * NOTE: community_available and management_available are tracked here
 * for completeness but are NOT decremented by the CAP allotment engine —
 * they are managed directly by the college. They are included so the
 * admin dashboard can show a unified vacancy picture across all quota types.
 */
@Entity('seat_vacancies')
@Index('IDX_vacancy_seat_matrix_id', ['seatMatrixId'])
@Index('IDX_vacancy_round_id', ['roundId'])
@Unique('UQ_vacancy_course_round_year', [
  'collegeCourseId',
  'roundId',
  'academicYear',
])
export class SeatVacancy {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'seat_matrix_id', type: 'varchar', length: 36 })
  seatMatrixId!: string;

  @Column({ name: 'college_course_id', type: 'varchar', length: 36 })
  collegeCourseId!: string;

  @Column({ name: 'round_id', type: 'uuid' })
  roundId!: string;

  @Column({ name: 'academic_year', type: 'varchar', length: 10 })
  academicYear!: string;

  // ── CAP quota vacancies ───────────────────────────────────────────────────
  // Pair of (available, allotted) for every quota type.
  // available + allotted = total seats from SeatMatrix (invariant).

  @Column({ name: 'general_available', type: 'int', default: 0 })
  generalAvailable!: number;

  @Column({ name: 'general_allotted', type: 'int', default: 0 })
  generalAllotted!: number;

  @Column({ name: 'sc_available', type: 'int', default: 0 })
  scAvailable!: number;

  @Column({ name: 'sc_allotted', type: 'int', default: 0 })
  scAllotted!: number;

  @Column({ name: 'st_available', type: 'int', default: 0 })
  stAvailable!: number;

  @Column({ name: 'st_allotted', type: 'int', default: 0 })
  stAllotted!: number;

  @Column({ name: 'sebc_etb_available', type: 'int', default: 0 })
  sebcEtbAvailable!: number;

  @Column({ name: 'sebc_etb_allotted', type: 'int', default: 0 })
  sebcEtbAllotted!: number;

  @Column({ name: 'sebc_mu_available', type: 'int', default: 0 })
  sebcMuAvailable!: number;

  @Column({ name: 'sebc_mu_allotted', type: 'int', default: 0 })
  sebcMuAllotted!: number;

  @Column({ name: 'sebc_lc_available', type: 'int', default: 0 })
  sebcLcAvailable!: number;

  @Column({ name: 'sebc_lc_allotted', type: 'int', default: 0 })
  sebcLcAllotted!: number;

  @Column({ name: 'sebc_obx_available', type: 'int', default: 0 })
  sebcObxAvailable!: number;

  @Column({ name: 'sebc_obx_allotted', type: 'int', default: 0 })
  sebcObxAllotted!: number;

  @Column({ name: 'sebc_obh_available', type: 'int', default: 0 })
  sebcObhAvailable!: number;

  @Column({ name: 'sebc_obh_allotted', type: 'int', default: 0 })
  sebcObhAllotted!: number;

  @Column({ name: 'ews_available', type: 'int', default: 0 })
  ewsAvailable!: number;

  @Column({ name: 'ews_allotted', type: 'int', default: 0 })
  ewsAllotted!: number;

  // ── Community & Management (tracked but not CAP-allotted) ─────────────────

  @Column({ name: 'community_available', type: 'int', default: 0 })
  communityAvailable!: number;

  @Column({ name: 'community_allotted', type: 'int', default: 0 })
  communityAllotted!: number;

  @Column({ name: 'management_available', type: 'int', default: 0 })
  managementAvailable!: number;

  @Column({ name: 'management_allotted', type: 'int', default: 0 })
  managementAllotted!: number;

  // ── Extra-numerary quota vacancies ────────────────────────────────────────

  @Column({ name: 'pwbd_available', type: 'int', default: 0 })
  pwbdAvailable!: number;

  @Column({ name: 'pwbd_allotted', type: 'int', default: 0 })
  pwbdAllotted!: number;

  @Column({ name: 'transgender_available', type: 'int', default: 0 })
  transgenderAvailable!: number;

  @Column({ name: 'transgender_allotted', type: 'int', default: 0 })
  transgenderAllotted!: number;

  @Column({ name: 'sports_available', type: 'int', default: 0 })
  sportsAvailable!: number;

  @Column({ name: 'sports_allotted', type: 'int', default: 0 })
  sportsAllotted!: number;

  @Column({ name: 'govt_home_available', type: 'int', default: 0 })
  govtHomeAvailable!: number;

  @Column({ name: 'govt_home_allotted', type: 'int', default: 0 })
  govtHomeAllotted!: number;

  @Column({ name: 'lakshadweep_available', type: 'int', default: 0 })
  lakshadweepAvailable!: number;

  @Column({ name: 'lakshadweep_allotted', type: 'int', default: 0 })
  lakshadweepAllotted!: number;

  @Column({ name: 'jk_available', type: 'int', default: 0 })
  jkAvailable!: number;

  @Column({ name: 'jk_allotted', type: 'int', default: 0 })
  jkAllotted!: number;

  @Column({ name: 'andaman_available', type: 'int', default: 0 })
  andamanAvailable!: number;

  @Column({ name: 'andaman_allotted', type: 'int', default: 0 })
  andamanAllotted!: number;

  @Column({ name: 'klm_available', type: 'int', default: 0 })
  klmAvailable!: number;

  @Column({ name: 'klm_allotted', type: 'int', default: 0 })
  klmAllotted!: number;

  @Column({ name: 'ulm_available', type: 'int', default: 0 })
  ulmAvailable!: number;

  @Column({ name: 'ulm_allotted', type: 'int', default: 0 })
  ulmAllotted!: number;

  @Column({ name: 'manipur_available', type: 'int', default: 0 })
  strifeHitAvailable!: number;

  @Column({ name: 'manipur_allotted', type: 'int', default: 0 })
  strifeHitAllotted!: number;

  @Column({ name: 'kashmiri_migrant_available', type: 'int', default: 0 })
  kashmiriMigrantAvailable!: number;

  @Column({ name: 'kashmiri_migrant_allotted', type: 'int', default: 0 })
  kashmiriMigrantAllotted!: number;

  @Column({ name: 'armed_forces_available', type: 'int', default: 0 })
  armedForcesAvailable!: number;

  @Column({ name: 'armed_forces_allotted', type: 'int', default: 0 })
  armedForcesAllotted!: number;

  // ── Derived totals ────────────────────────────────────────────────────────

  /** Total CAP seats still available across all CAP quota types. */
  @Column({ name: 'total_cap_available', type: 'int', default: 0 })
  totalCapAvailable!: number;

  /** Total physical seats still available across all quota types. */
  @Column({ name: 'total_physical_available', type: 'int', default: 0 })
  totalPhysicalAvailable!: number;

  // ── Conversion log ────────────────────────────────────────────────────────

  /**
   * Append-only JSON array recording every seat conversion that occurred
   * during the post-round cascade for this college_course.
   *
   * Each entry shape:
   * {
   *   round: number,
   *   from_quota: string,       -- e.g. 'sc'
   *   to_quota: string,         -- e.g. 'st'
   *   seats_converted: number,
   *   reason: string,           -- e.g. 'SC seats unavailed, transferred to ST'
   *   converted_at: string      -- ISO datetime
   * }
   *
   * Immutable audit trail — never overwrite entries, only append.
   */
  @Column({
    name: 'conversion_log',
    type: 'json',
    nullable: true,
    default: null,
  })
  conversionLog!: ConversionLogEntry[] | null;

  // ── Audit ─────────────────────────────────────────────────────────────────

  @Column({ name: 'initialized_by', type: 'uuid', nullable: true })
  initializedBy!: string | null;

  @Column({ name: 'last_updated_by', type: 'uuid', nullable: true })
  lastUpdatedBy!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @ManyToOne(() => SeatMatrix, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'seat_matrix_id' })
  seatMatrix!: SeatMatrix;

  @ManyToOne(() => AllotmentRound, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'round_id' })
  round!: AllotmentRound;
}

// ── Supporting interfaces ──────────────────────────────────────────────────

export interface ConversionLogEntry {
  round: number;
  fromQuota: string;
  toQuota: string;
  seatsConverted: number;
  reason: string;
  convertedAt: string; // ISO 8601 datetime string
}
