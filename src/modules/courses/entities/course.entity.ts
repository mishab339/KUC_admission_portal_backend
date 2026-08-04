import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CourseType } from '../enum/course-type.enum';
import { College } from '../../colleges/entities/college.entity';
import { Department } from '../../colleges/entities/department.entity';
import { CollegeCourse } from '../../colleges/entities/college-course.entity';

// ============================================================================
// 1. ELIGIBILITY RULE INTERFACES
// ============================================================================
export interface EligibilityRule {
  minAggregatePercent?: number;
  // Specific category relaxations if required (e.g., Computational Math)
  minAggregatePercentCategory?: { [category: string]: number };
  // Required subjects (e.g., student MUST have studied Mathematics or Biology)
  requiredSubjects?: string[];
  // Allowed streams (e.g., Science stream only)
  requiredStreams?: string[];
  // Stream specific rule: candidate from non-commerce stream must have 45% aggregate
  nonCommerceMinPercent?: number;
  maxBacklogsAllowed?: number;
  allowedBoards?: string[];
}

// ============================================================================
// 2. INDEX CALCULATION RULE INTERFACES
// ============================================================================
export interface SubjectWeightage {
  subject: string;
  type: 'FLAT' | 'MULTIPLIER' | 'PERCENTAGE';
  value: number; // e.g., 20 for flat, 2 for multiplier, 0.20 for 20%
}

export interface IndexRule {
  type: 'STANDARD' | 'LANGUAGE' | 'COMMERCE' | 'APTITUDE_50_50' | 'NO_INDEX';
  // Base subjects added directly to aggregate (e.g., Physics, Chemistry)
  directSubjectAddition?: string[];
  // Complex weightages (e.g., 20% of Computer Science, Twice the marks of Malayalam)
  weightages?: SubjectWeightage[];
  // Cap on maximum weightage (e.g., B.Com commerce subject weightage max 75)
  maxWeightageLimit?: number;
}

// ============================================================================
// 3. COURSE ENTITY
// ============================================================================
@Entity('courses')
@Index(['courseType'])
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, length: 50 })
  courseCode!: string;

  @Column({ length: 255 })
  courseName!: string;

  @Column({ type: 'enum', enum: CourseType })
  courseType!: CourseType;

  @Column({ default: false })
  isInCap!: boolean;

  // Eligibility Rule stored as JSON (Typed)
  @Column({ type: 'json',nullable:true })
  eligibilityRule!: EligibilityRule | null;

  @Column({ type: 'text', nullable: true })
  eligibilityDescription!: string;

  // Index Calculation Rule stored as JSON (Typed)
  @Column({ type: 'json' ,nullable:true})
  indexRule!: IndexRule | null;

  @Column({ type: 'text', nullable: true })
  indexCalculationDescription!: string;

@OneToMany(() => CollegeCourse, (collegeCourse) => collegeCourse.course)
collegeCourses!: CollegeCourse[];

  // Additional fields
  @Column({ type: 'int', default: 0 })
  duration!: number; // in years

  @Column({ type: 'int', default: 0 })
  totalSeats!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  courseFee!: number;

  @Column({ type: 'text', nullable: true })
  courseDescription!: string;

  @Column({ type: 'simple-array', nullable: true })
  subjects!: string[];

  @Column({ type: 'json', nullable: true })
  metadata?: Record<string, any>;

  @ManyToOne(() => Department, (department) => department.courses, { nullable: true })
  @JoinColumn({ name: 'departmentId' })
  department!: Department;

  @Column({ nullable: true })
  departmentId!: string;

  // Status
  @Column({ default: true })
  isActive!: boolean;

  @Column({ default: true })
  isAdmissionOpen!: boolean;

  @Column({ type: 'date', nullable: true })
  admissionStartDate!: Date;

  @Column({ type: 'date', nullable: true })
  admissionEndDate!: Date;

  // Audit fields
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