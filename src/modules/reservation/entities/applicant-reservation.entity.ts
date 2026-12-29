import { Nominee } from '@/modules/nominee/entities/nominee.entity';
//
import {
  Entity,
  PrimaryColumn,
  Column,
  OneToOne,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Religion } from '@/modules/reservation/entities/religion.entity';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';
import { Caste } from '@/modules/reservation/entities/caste.entity';
import { Application } from '@/modules/applications/entities/application.entity';

export function normalizedCreamyLayer(value: string) {
  return value?.trim().toLowerCase().replace(/[ -]/g, '_').replace(/_layer$/, '');
}

export function getEligibleCategoryCode(
  reservation: ApplicantReservation,
  isKeralite: boolean | undefined,
): string {
  if (isKeralite !== true || reservation.isCategoryClaimRejected) return 'GENERAL';
  const code = reservation.category.code;
  if ((code === 'SEBC' || code.startsWith('SEBC_')) &&
      normalizedCreamyLayer(reservation.creamyLayerCategory) !== 'non_creamy')
    return 'GENERAL';
  return code;
}

export enum NccCertificateType {
  A = 'A',
  B = 'B',
  C = 'C',
}

@Entity('applicant_reservation')
export class ApplicantReservation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  // ============================================================================
  // 1. RESERVATION & CATEGORY DETAILS
  // ============================================================================
  @Column({ name: 'religion_id' })
  religionId!: number;

  @Column({ name: 'category_id' })
  categoryId!: number;

  @Column({ name: 'is_category_claim_rejected', default: false })
  isCategoryClaimRejected!: boolean;

  @Column({ name: 'caste_id' })
  casteId!: number;

  @Column({
    type: 'varchar',
    name: 'creamy_layer_category',
    default: 'not_applicable',
  })
  creamyLayerCategory!: string;

  @Column({ name: 'is_eligible_for_community_reservation', default: false })
  isEligibleForCommunityReservation!: boolean;

  @Column({ name: 'is_oec', default: false })
  isOec!: boolean;

  @Column({ name: 'is_pwbd', default: false })
  isPwbd!: boolean;

  @Column({ name: 'is_ews', default: false })
  isEws!: boolean;

  // ============================================================================
  // 2. MULTI-SELECT WEIGHTAGE FLAGS (Booleans)
  // ============================================================================
  @Column({ name: 'has_nss', default: false })
  hasNss!: boolean;

  @Column({ name: 'has_ncc', default: false })
  hasNcc!: boolean;

  @Column({ name: 'has_spc', default: false })
  hasSpc!: boolean;

  @Column({ name: 'has_scouts', default: false })
  hasScouts!: boolean;

  @Column({ name: 'has_rajyamudra_or_nanmamudra', default: false })
  hasRajyamudraOrNanmamudra!: boolean;

  @Column({ name: 'is_ex_service_dependent', default: false })
  isExServiceDependent!: boolean;

  // Optional certificate numbers (populated later during verification/admission if needed)
  @Column({ type: 'varchar', length: 50, name: 'nss_cert_no', nullable: true })
  nssCertNo!: string | null;

  @Column({
    type: 'enum',
    enum: NccCertificateType,
    name: 'ncc_certificate_type',
    nullable: true,
  })
  nccCertificateType!: NccCertificateType | null;

  @Column({ type: 'varchar', length: 50, name: 'ncc_cert_no', nullable: true })
  nccCertNo!: string | null;

  @Column({ type: 'varchar', length: 50, name: 'spc_cert_no', nullable: true })
  spcCertNo!: string | null;

  // ============================================================================
  // 3. MISCELLANEOUS DETAILS
  // ============================================================================
  @Column({ type: 'int', name: 'nominee_type_id', nullable: true })
  legacyNomineeTypeId!: number | null;

  @Column({ type: 'uuid', name: 'nominee_id', nullable: true })
  nomineeTypeId!: string | null;

  @ManyToOne(() => Nominee, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'nominee_id' })
  nominee!: Nominee | null;

  @Column({ type: 'boolean', name: 'pref_private', default: false })
  prefPrivate!: boolean;

  @Column({ type: 'boolean', name: 'regular_degree_completed', default: false })
  regularDegreeCompleted!: boolean;

  @Column({ type: 'int', nullable: true })
  age!: number | null;

  @Column({ type: 'boolean', name: 'is_sports_quota', default: false })
  isSportsQuota!: boolean;

  @Column({ type: 'varchar', length: 50, name: 'sports_level', nullable: true })
  sportsLevel!: string | null;

  @Column({ type: 'varchar', length: 100, name: 'sports_item', nullable: true })
  sportsItem!: string | null;

  // ============================================================================
  // RELATIONSHIPS
  // ============================================================================
  @OneToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @ManyToOne(() => Religion, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'religion_id' })
  religion!: Religion;

  @ManyToOne(() => ReservationCategory, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category!: ReservationCategory;

  @ManyToOne(() => Caste, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'caste_id' })
  caste!: Caste;

  // Timestamps
  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
