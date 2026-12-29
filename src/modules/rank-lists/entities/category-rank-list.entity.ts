import { CategoryRankListRun } from '@/modules/rank-lists/entities/category-rank-list-run.entity';
import {
  Entity,
  Unique,
  Index,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

@Entity('category_rank_list')
@Unique('UQ_category_rank_list_run_application', [
  'categoryRankListRunId',
  'applicationId',
])
@Index('IDX_category_rank_list_course_category_rank', [
  'collegeCourseId',
  'reservationCategoryId',
  'categoryRank',
])
export class CategoryRankList {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  categoryRankListRunId!: string;

  @Column({ type: 'uuid' })
  collegeCourseId!: string;

  /** The candidate's studentCategoryId, as claimed at application time — this IS the partition key */
  @Column({ type: 'uuid' })
  reservationCategoryId!: string;

  @Column({ type: 'uuid' })
  applicationId!: string;

  @Column({ type: 'int' })
  categoryRank!: number;

  @Column({ type: 'int' })
  preferenceNo!: number;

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

  @Column({ type: 'varchar', length: 20 })
  gender!: string;

  @Column({ default: true })
  isExists!: boolean;

  @Column({ default: false })
  isAllotted!: boolean;

  @Column({ type: 'uuid', nullable: true })
  holdCollegeId!: string | null;

  @Column({ type: 'uuid', nullable: true })
  holdCourseId!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => CategoryRankListRun, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'category_rank_list_run_id', referencedColumnName: 'id' })
  categoryRankListRun!: CategoryRankListRun;
}
