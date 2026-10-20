import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import { SeatRuleQuota } from '@/modules/seat-matrix/entities/seat-rule-template.entity.ts/seat-rule-quota.entity';
import {
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  Entity,
  Index,
} from 'typeorm';


@Entity('seat_rule_templates')
@Index(['collegeCategory', 'communityCategory', 'courseCategory', 'academicYear'])
export class SeatRuleTemplateEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 150 })
  name!: string; // e.g. "Government Colleges Standard Rule - 2025-26"

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'enum', enum: CollegeCategory })
  collegeCategory!: CollegeCategory;

  @Column({
    type: 'enum',
    enum: CollegeCommunityCategory,
    default: CollegeCommunityCategory.NOT_APPLICABLE,
  })
  communityCategory!: CollegeCommunityCategory;

  @Column({
    type: 'enum',
    enum: CourseCategory,
    default: CourseCategory.AIDED,
  })
  courseCategory!: CourseCategory;

  /** Nullable: If set, applies only to that specific district (e.g., Wayanad district special SC/ST split) */
  @Column({ name: 'district_id', type: 'int', nullable: true })
  districtId!: number | null;

  @Column({ name: 'academic_year', length: 10, default: '2025-2026' })
  academicYear!: string;

  @Column({ default: true })
  isActive!: boolean;

  @OneToMany(() => SeatRuleQuota, (quota) => quota.ruleTemplate, {
    cascade: true,
    eager: true,
  })
  quotas!: SeatRuleQuota[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
