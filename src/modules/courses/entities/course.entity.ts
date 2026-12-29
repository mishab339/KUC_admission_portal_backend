import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { Department } from '@/modules/colleges/entities/department.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';

@Entity('courses')
@Index(['courseType'])
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, length: 50 })
  courseCode!: string;

  @Column({ length: 255 })
  courseName!: string;

  // Defines the primary subject mark used for tie-breaking
  @Column({
    name: 'tie_breaker_subject_name',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  tieBreakerSubjectName!: string | null; // Legacy column name. Stores a canonical subject code (MATH, ACC, ENG).

  @Column({ type: 'enum', enum: CourseType })
  courseType!: CourseType;

  @Column({ default: false })
  isInCap!: boolean;

  // Modified to accept any JSON payload
  @Column({ type: 'json', nullable: true })
  eligibilityRule!: Record<string, any> | null;

  @Column({ type: 'text', nullable: true })
  eligibilityDescription!: string;

  // Modified to accept any JSON payload
  @Column({ type: 'json', nullable: true })
  indexRule!: Record<string, any> | null;

  @Column({ type: 'text', nullable: true })
  indexCalculationDescription!: string;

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

  @ManyToOne(() => Department, (department) => department.courses, {
    nullable: true,
  })
  @JoinColumn({ name: 'departmentId' })
  department!: Department;

  @OneToMany(() => CollegeCourse, (collegeCourse) => collegeCourse.course)
  collegeCourses!: CollegeCourse[];
}
