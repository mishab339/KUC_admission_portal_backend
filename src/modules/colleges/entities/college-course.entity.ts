import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
} from 'typeorm';
import { College } from '@/modules/colleges/entities/college.entity';
import { Course } from '@/modules/courses/entities/course.entity';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';

@Entity('college_courses')
@Unique(['collegeId', 'courseId', 'category']) // Ensures a college can't add the same course twice
@Index('IDX_college_courses_course_id', ['courseId'])
export class CollegeCourse {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'college_id', type: 'uuid' })
  collegeId!: string;

  @Column({ name: 'course_id', type: 'uuid' })
  courseId!: string;

  // Distinguishes between Aided vs Unaided seat allocations
  @Column({
    type: 'enum',
    enum: CourseCategory,
    default: CourseCategory.AIDED,
  })
  category!: CourseCategory;

  // College-specific seat count used during Allotment
  @Column({ type: 'int', default: 0 })
  seatsCount!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  collegeSpecificFee!: number | null;

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @ManyToOne(() => College, (college) => college.collegeCourses, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'college_id' })
  college!: College;

  @ManyToOne(() => Course, (course) => course.collegeCourses, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'course_id' })
  course!: Course;
}
