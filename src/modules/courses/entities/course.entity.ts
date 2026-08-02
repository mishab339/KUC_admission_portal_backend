import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CourseType } from '../enum/course-type.enum';
import { EligibilityRule } from '../interfaces/eligibility.interface';
import { IndexCalculationRule } from '../interfaces/index.interface';
import { College } from '../../colleges/entities/college.entity';
import { Department } from '../../colleges/entities/department.entity';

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

  // Eligibility Rule stored as JSON
  @Column({ type: 'json' })
  eligibilityRule!: EligibilityRule;

  @Column({ type: 'text', nullable: true })
  eligibilityDescription!: string;

  // Index Calculation Rule stored as JSON
  @Column({ type: 'json' })
  indexCalculationRule!: IndexCalculationRule;

  @Column({ type: 'text', nullable: true })
  indexCalculationDescription!: string;

  @ManyToMany(() => College, (College) => College.courses)
  colleges!: College[];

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
  metadata!: Record<string, any>;

  @ManyToOne(() => Department, (department) => department.courses,{nullable:true})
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

  //Audit field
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
