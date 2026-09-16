import {
  Entity,
  Unique,
  Index,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('category_rank_list_entries')
@Unique('UQ_category_rank_list_entry_run_application', [
  'categoryRankListRunId',
  'applicationId',
])
@Index('IDX_category_rank_list_entry_course_category_rank', [
  'collegeCourseId',
  'categoryId',
  'rankInCategory',
])
export class CategoryRankListEntry {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  categoryRankListRunId!: string;

  @Column({ type: 'uuid' })
  collegeCourseId!: string;

  /** The candidate's studentCategoryId, as claimed at application time — this IS the partition key */
  @Column({ type: 'uuid' })
  categoryId!: string;

  @Column({ type: 'uuid' })
  applicationId!: string;

  @Column({ type: 'int' })
  rankInCategory!: number;

  @Column({ type: 'int' })
  preferenceNo!: number;

  @Column({ type: 'decimal', precision: 7, scale: 2 })
  indexTotal!: string;

  @Column({ type: 'decimal', precision: 6, scale: 2 })
  subjectMark!: string;

  @Column({ type: 'decimal', precision: 6, scale: 2 })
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
}
