import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CollegeCategory } from '../enums/college-category.enum';
import { CollegeType } from '../enums/college-type.enum';
import { CollegeCommunityCategory } from '../enums/college-community-category.enum';
import { Course } from '../../courses/entities/course.entity';

@Entity('colleges')
@Index(['district', 'taluk'])
@Index(['collegeCode'])
@Index(['collegeName'])
@Index(['email'])
export class College {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, length: 50 })
  collegeCode!: string;

  @Column({ length: 255 })
  @Index()
  collegeName!: string;

  @Column({ type: 'text' })
  collegeAddress!: string;

  @Column({ type: 'enum', enum: CollegeCategory })
  collegeCategory!: CollegeCategory;

  @Column({ type: 'simple-array' })
  collegeTypes!: CollegeType[];

  @Column({ length: 250 })
  @Index()
  district!: string;

  @Column({ length: 250 })
  @Index()
  taluk!: string;

  @Column({ length: 50 })
  pincode!: string;

  @Column({ length: 100, nullable: true, default: 'kerala' })
  state!: string;

  @Column({ default: false })
  isInCap!: boolean;

  @Column({ type: 'enum', enum: CollegeCommunityCategory })
  communityCategory!: CollegeCommunityCategory;

  @Column({ length: 15, nullable: true })
  contactNumber!: string;

  @Column({ length: 255, unique: true })
  @Index()
  email!: string;

  @Column({ type: 'text', nullable: true })
  websiteUrl!: string;

  @Column({ type: 'text', nullable: true })
  description!: string;

  @Column({ nullable: true })
  logoUrl!: string;

  @Column({ nullable: true })
  imageUrl!: string;

  @Column({ default: true })
  isActive!: boolean;

  @ManyToMany(() => Course, (course) => course.colleges)
  @JoinTable({ name: 'college_courses' })
  courses!: Course[];

  @Column({ default: false })
  isAdmissionOpen!: boolean;

  admissionStartDate!: Date;

  @Column({ type: 'date', nullable: true })
  admissionEndDate!: Date;

  @Column({ nullable: true })
  createdBy!: string;

  @Column({ nullable: true })
  updatedBy!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @Column({ type: 'timestamp', nullable: true })
  deletedAt!: Date | null;
}
