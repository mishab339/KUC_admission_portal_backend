import { Entity, Index, PrimaryGeneratedColumn, Column, CreateDateColumn } from "typeorm";
import { RankListRunStatus } from "../enums/ranklist-status.enum";

/**
 * One run per collegeCourseId — NOT per round. Merit order is a function
 * of index mark + tie-break criteria, none of which change as allotment
 * rounds proceed, so there is nothing to regenerate round to round.
 *
 * Regeneration still exists for the rare case that actually invalidates
 * ranking — a marks correction, an appeal outcome, an eligibility
 * re-evaluation — and follows the same supersede-not-delete pattern as
 * before. It is reason-driven, not schedule-driven.
 */

@Entity('rank_list_runs')
@Index('IDX_rank_list_run_college_course', ['collegeCourseId'])
export class RankListRun {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
 
  @Column({ type: 'uuid' })
  collegeCourseId!: string;
 
  @Column({ type: 'enum', enum: RankListRunStatus, default: RankListRunStatus.PENDING })
  status!: RankListRunStatus;
 
  @Column({ type: 'int', nullable: true })
  totalCandidates!: number | null;
 
  /** Why this run exists — 'initial' for the first generation, or a reason string for a correction-triggered regeneration */
  @Column({ type: 'varchar', length: 255, default: 'initial' })
  reason!: string;
 
  @Column({ type: 'text', nullable: true })
  errorMessage!: string | null;
 
  @Column({ type: 'datetime', nullable: true })
  startedAt!: Date | null;
 
  @Column({ type: 'datetime', nullable: true })
  completedAt!: Date | null;
 
  @Column({ type: 'uuid', nullable: true })
  triggeredBy!: string | null;
 
  @CreateDateColumn()
  createdAt!: Date;
}