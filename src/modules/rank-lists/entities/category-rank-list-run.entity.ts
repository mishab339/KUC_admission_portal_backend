import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { RankListRunStatus } from '@/modules/rank-lists/enums/rank-list-status.enum';

@Entity('category_rank_list_runs')
@Index('IDX_category_rank_list_run_college_course', ['collegeCourseId'])
export class CategoryRankListRun {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  collegeCourseId!: string;

  @Column({
    type: 'enum',
    enum: RankListRunStatus,
    default: RankListRunStatus.PENDING,
  })
  status!: RankListRunStatus;

  @Column({ type: 'int', nullable: true })
  totalCandidates!: number | null;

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

  @Column({ type: 'uuid', nullable: true })
  approvedBy!: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}
