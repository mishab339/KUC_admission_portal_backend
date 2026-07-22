// src/modules/applications/entities/applicant-misc-details.entity.ts
import { Entity, PrimaryColumn, Column, OneToOne, JoinColumn } from 'typeorm';
import { Application } from './application.entity';

@Entity('applicant_misc_details')
export class ApplicantMiscDetails {
  @PrimaryColumn({ name: 'application_id' })
  applicationId!: string;

  @Column({ type: 'int', name: 'nominee_type_id', nullable: true })
  nomineeTypeId!: number | null;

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

  @OneToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;
}
