import { AllotmentRound } from '@/modules/allotment/entities/allotment-round.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

export enum AllotmentStatus {
  WITHDRAWN = 'WITHDRAWN',
  ADMISSION_CANCELLED = 'ADMISSION_CANCELLED',
  ALLOTTED = 'ALLOTTED', // Allotted, waiting for student reporting
  TEMPORARY_ADMITTED = 'TEMPORARY_ADMITTED', // Retained seat, higher options floating
  PERMANENT_ADMITTED = 'PERMANENT_ADMITTED', // Admitted permanently, excluded from future rounds
  UPGRADED_RELIEVED = 'UPGRADED_RELIEVED', // Upgraded to higher option in a later round; old seat released
  CANCELLED_NON_REPORTING = 'CANCELLED_NON_REPORTING', // Forfeited due to failure to report/pay fee
  REJECTED_VERIFICATION = 'REJECTED_VERIFICATION', // College rejected documents at physical reporting
}

export enum AllotmentQuotaType {
  OPEN_MERIT = 'OPEN_MERIT',
  SC = 'SC',
  ST = 'ST',
  SEBC_ETB = 'SEBC_ETB',
  SEBC_MU = 'SEBC_MU',
  SEBC_OBH = 'SEBC_OBH',
  SEBC_LC = 'SEBC_LC',
  SEBC_OBX = 'SEBC_OBX',
  EWS = 'EWS',
  OEC = 'OEC',
  MANAGING_COMMUNITY = 'MANAGING_COMMUNITY',
  COMMUNITY = 'COMMUNITY',
  MANAGEMENT = 'MANAGEMENT',
  PWBD = 'PWBD',
  SPORTS = 'SPORTS',
  TRANSGENDER = 'TRANSGENDER',
  CHILDRENS_HOME = 'CHILDRENS_HOME',
  NOMINEE = 'NOMINEE',
}

@Entity('allotments')
@Unique('UQ_allotment_round_application', ['roundId', 'applicationId'])
@Index('IDX_allotment_course_round', ['collegeCourseId', 'roundId'])
@Index('IDX_allotment_status', ['status'])
export class Allotment {
  @Column({name:'withdrawal_request',type:'json',nullable:true})
  withdrawalRequest!: {
    id:string;
    status:'WITHDRAWAL_REQUESTED'|'APPROVED'|'REJECTED'|'CANCELLED';
    requestedBy:string;
    requestedAt:string;
    reason:string;
    reviewedBy?:string;
    reviewedAt?:string;
    remarks?:string;
    duesCleared?:boolean;
  } | null;

  @Column({name:'admission_exit',type:'json',nullable:true})
  admissionExit!: {
    previousStatus: AllotmentStatus;
    reason:string;
    actorId:string;
    source:'APPLICANT'|'COLLEGE'|'ADMIN'|'TRANSFER_CERTIFICATE'|'COLLEGE_APPROVAL';
    recordedAt:string;
    releasedRoundIds:string[];
  } | null;

  @Column({ name: 'cancelled_option_ids', type: 'json', nullable: true })
  cancelledOptionIds!: string[] | null;

  @Column({ name: 'reconsideration_requested_at', type: 'datetime', nullable: true })
  reconsiderationRequestedAt!: Date | null;

  @Column({ name: 'college_verified_by', type: 'uuid', nullable: true })
  collegeVerifiedBy!: string | null;

  @Column({ name: 'recognition_review', type:'json',nullable:true })
recognitionReview!: {decision:string;boardId:number;academicRecordId:string;reviewedBy:string;reviewedAt:string}|null;

  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'round_id', type: 'uuid' })
  @Index()
  roundId!: string;

  @ManyToOne(() => AllotmentRound, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'round_id' })
  round!: AllotmentRound;

  @Column({ name: 'application_id', type: 'uuid' })
  @Index()
  applicationId!: string;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @Column({ name: 'college_course_id', type: 'uuid' })
  collegeCourseId!: string;

  @ManyToOne(() => CollegeCourse, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'college_course_id' })
  collegeCourse!: CollegeCourse;

  @Column({ name: 'applicant_option_id', type: 'uuid' })
  applicantOptionId!: string;

  @ManyToOne(() => ApplicantOption, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'applicant_option_id' })
  applicantOption!: ApplicantOption;

  /** Priority rank of the option allotted (e.g. 1st preference, 4th preference) */
  @Column({ name: 'allotted_preference_number', type: 'int' })
  allottedPreferenceNumber!: number;

  /** The exact quota column against which the seat was allotted */
  @Column({
    name: 'allotted_quota',
    type: 'varchar',
    length: 50,
  })
  allottedQuota!: AllotmentQuotaType;

  @Column({
    name: 'converted_from_quota',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  convertedFromQuota!: AllotmentQuotaType | null;

  /** Snapshot of the candidate's normalized index marks for this course */
  @Column({ name: 'index_mark', type: 'decimal', precision: 7, scale: 2 })
  indexMark!: string;

  /** Candidate's general merit rank in this course ranklist */
  @Column({ name: 'general_rank', type: 'int' })
  generalRank!: number;

  /** Current admission lifecycle status */
  @Column({
    type: 'varchar',
    length: 50,
    default: AllotmentStatus.ALLOTTED,
  })
  status!: AllotmentStatus;

  /** Mandatory University token fee payment transaction ID */
  @Column({
    name: 'fee_transaction_id',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  feeTransactionId!: string | null;

  @Column({ name: 'fee_paid_at', type: 'datetime', nullable: true })
  feePaidAt!: Date | null;

  /** Timestamp when candidate confirmed Temporary or Permanent admission */
  @Column({ name: 'decision_submitted_at', type: 'datetime', nullable: true })
  decisionSubmittedAt!: Date | null;

  /** College principal/nodal officer document verification status */
  @Column({ name: 'college_verified_at', type: 'datetime', nullable: true })
  collegeVerifiedAt!: Date | null;

  @Column({ name: 'verification_remarks', type: 'text', nullable: true })
  verificationRemarks!: string | null;

  @Column({ name: 'is_trial', type: 'boolean', default: false })
  isTrial!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}

// Open transfers permanently change the vacancy pool. Other converted
// admissions occupy the source quota until the seat is released.
export function getSeatQuota(
  allotment: Pick<Allotment, 'allottedQuota' | 'convertedFromQuota'>,
) {
  return allotment.allottedQuota === AllotmentQuotaType.OPEN_MERIT
    ? allotment.allottedQuota
    : (allotment.convertedFromQuota ?? allotment.allottedQuota);
}
