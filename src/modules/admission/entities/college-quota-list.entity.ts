import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

export enum CollegeQuota {
  MANAGEMENT = 'MANAGEMENT',
  COMMUNITY = 'COMMUNITY',
  SPORTS = 'SPORTS',
}

export interface CollegeQuotaEntry {
  applicationId: string;
  applicationNumber: string;
  indexMark: number;
  subjectMark: number;
  englishMark: number;
  dateOfBirth: string;
  rank: number;
  offeredRoundId?: string;
  declinedAt?: string;
}

@Entity('college_quota_lists')
@Unique(['collegeCourseId', 'quota'])
export class CollegeQuotaList {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ type: 'uuid' }) collegeCourseId!: string;
  @Column({ type: 'varchar', length: 20 }) quota!: CollegeQuota;
  @Column({ type: 'json' }) entries!: CollegeQuotaEntry[];
  @Column({ type: 'varchar', length: 200 }) selectionReference!: string;
  @Column({ type: 'uuid' }) recordedBy!: string;
  @Column({ type: 'datetime' }) publishedAt!: Date;
  @Column({ type: 'datetime', nullable: true }) finalizedAt!: Date | null;
}
