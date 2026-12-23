import {
  Entity,
  Unique,
  Index,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { GeneralRankListRun } from '@/modules/rank-lists/entities/general-rank-list-run.entity';

/**
 * One row per (collegeCourseId, applicationId), generated once and then
 * LIVE for the entire allotment process. `rankGeneral` is immutable —
 * merit order doesn't change. `isAllotted`, `holdCollegeId`,
 * `holdCourseId`, `isExists` are the mutable surface: the allotment
 * engine updates these in place as rounds run. Every mutation should be
 * paired with an AllotmentEvent row (see allotment.entity.ts) so the
 * round-by-round history is still reconstructable even though this row
 * itself doesn't carry a round number.
 */

@Entity('general_rank_list')
@Unique('UQ_rank_list_run_application', ['rankListRunId', 'applicationId'])
@Index('IDX_rank_list_college_course_rank', ['collegeCourseId', 'rankGeneral'])
export class GeneralRankList {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  rankListRunId!: string;

  @Column({ type: 'uuid' })
  collegeCourseId!: string;

  @Column({ type: 'uuid' })
  applicationId!: string;

  @Column({ type: 'int' })
  rankGeneral!: number;

  @Column({ type: 'int' })
  preferenceNo!: number; // which slot this college_course held in the candidate's own option list at generation time

  @Column({ type: 'decimal', precision: 16, scale: 10 })
  indexTotal!: string;

  @Column({ type: 'decimal', precision: 16, scale: 10 })
  subjectMark!: string;

  @Column({ type: 'decimal', precision: 16, scale: 10 })
  englishMark!: string;

  @Column({ type: 'date' })
  dob!: string;

  @Column({ type: 'varchar', length: 255 })
  studentName!: string;

  @Column({ type: 'uuid', length: 50 })
  reservationCategoryId!: string;

  @Column({ type: 'varchar', length: 20 })
  gender!: string;

  @Column({ default: false })
  pwdStatus!: boolean;

  @Column({ default: false })
  ewsStatus!: boolean;

  @Column({ default: false })
  keralite!: boolean;

  @Column({ default: false })
  bpl!: boolean;

  // ---- mutable allotment status — updated by the allotment engine, not by rank list generation ----

  @Column({ default: true })
  isExists!: boolean;

  @Column({ default: false })
  isAllotted!: boolean;

  @Column({ type: 'uuid', nullable: true })
  holdCollegeId!: string | null;

  @Column({ type: 'uuid', nullable: true })
  holdCourseId!: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  nominee!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @ManyToOne(() => GeneralRankListRun, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rank_list_run_id', referencedColumnName: 'id' })
  rankListRun!: GeneralRankListRun;
}
