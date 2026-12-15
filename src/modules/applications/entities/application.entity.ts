import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '@/modules/users/entities/user.entity';

import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { ApplicationType } from '@/modules/applications/enum/application-type.enum';
import { ApplicationSteps } from '@/modules/applications/enum/application-steps.enum';
import { UUID } from 'crypto';
import { FeeCategory } from '@/modules/applications/enum/fee-category.enum';
import { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';

@Entity('applications')
@Index(['userId', 'applicationType'])
export class Application {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    name: 'user_id',
    type: 'varchar',
    unique: true,
  })
  userId!: string;

  @OneToOne(() => User, (user) => user.application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @Column({
    name: 'app_type',
    type: 'varchar',
    length: 50,
  })
  applicationType!: ApplicationType;

  @Column({
    name: 'application_no',
    length: 50,
    unique: true,
  })
  applicationNumber!: string;

  @Column({
    type: 'varchar',
    length: 50,
    default: ApplicationStatus.DRAFT,
  })
  status!: ApplicationStatus;

  @Column({
    name: 'fee_category',
    type: 'varchar',
    length: 50,
    default: FeeCategory.GENERAL,
  })
  feeCategory!: FeeCategory;

  @Column({
    name: 'current_step',
    type: 'varchar',
    length: 50,
    default: ApplicationSteps.STEP_1_PERSONAL,
  })
  currentStep!: ApplicationSteps;

  @Column({
    name: 'is_locked',
    default: false,
  })
  isLocked!: boolean;

  @Column({
    name: 'is_frozen',
    default: false,
  })
  isFrozen!: boolean;

  @Column({
    name: 'is_correction_fee_paid',
    default: false,
  })
  isCorrectionFeePaid!: boolean;

  @Column({
    name: 'is_application_fee_paid',
    default: false,
  })
  isApplicationFeePaid!: boolean;

  @Column({
    name: 'submitted_at',
    type: 'timestamp',
    nullable: true,
  })
  submittedAt?: Date;

  @CreateDateColumn({
    name: 'created_at',
  })
  createdAt!: Date;

  @OneToOne(() => ApplicantProfile, (details) => details.application, {
    cascade: true,
  })
  applicantProfile!: ApplicantProfile;

  // --- Added Relation ---
  @OneToMany(() => ApplicantOption, (option) => option.application, {
    cascade: true,
  })
  options!: ApplicantOption[];
}
