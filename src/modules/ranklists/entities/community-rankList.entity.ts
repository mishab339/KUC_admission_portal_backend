import {
  Entity,
  Unique,
  Index,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { RankListEntry } from '@/modules/ranklists/entities/general-rankList.entity';


@Entity('community_rank_list')
@Unique('UQ_community_rank_list_entry_rank_list_entry', ['rankListEntryId'])
@Index('IDX_community_rank_list_entry_college_course_code_rank', [
  'collegeCourseId',
  'communityCode',
  'rankCommunity',
])
export class CommunityRankListEntry {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  rankListEntryId!: string;

  @Column({ type: 'uuid' })
  collegeCourseId!: string;

  @Column({ type: 'varchar', length: 50 })
  communityCode!: string;

  @Column({ type: 'int' })
  rankCommunity!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToOne(() => RankListEntry, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'rankListEntryId' })
  rankListEntry!: RankListEntry;
}
