import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';

@Entity('college_course_capacity_configs')
@Unique('UQ_COURSE_CAPACITY_CONFIG_COURSE_YEAR', [
  'collegeCourseId',
  'academicYear',
])
export class CollegeCourseCapacityConfig {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'college_course_id', type: 'uuid' })
  @Index()
  collegeCourseId!: string;

  @OneToOne(() => CollegeCourse, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'college_course_id' })
  collegeCourse!: CollegeCourse;

  @Column({ name: 'academic_year', length: 10, default: '2025-2026' })
  academicYear!: string;

  /**
   * Hard Physical Ceiling: Maximum students the classroom/lab can physically hold.
   * e.g., Sanctioned = 60, but maxClassroomCapacity = 65.
   * Total seats (sanctioned + all supernumeraries) CANNOT exceed this number.
   */
  @Column({ name: 'max_classroom_capacity', type: 'int', default: 65 })
  maxClassroomCapacity!: number;

//   /**
//    * Supernumerary Cap: Maximum extra seats allowed above sanctioned intake.
//    * e.g., 5 seats total.
//    */
//   @Column({ name: 'max_supernumerary_cap', type: 'int', default: 5 })
//   maxSupernumeraryCap!: number;

  // ---------------------------------------------------------------------------
  // Admin Quota Toggles (Which extra reservations are enabled for this course?)
  // ---------------------------------------------------------------------------
  @Column({ name: 'allow_ews', type: 'boolean', default: true })
  allowEws!: boolean;

  @Column({ name: 'allow_pwbd', type: 'boolean', default: true })
  allowPwbd!: boolean;

  @Column({ name: 'allow_sports', type: 'boolean', default: true })
  allowSports!: boolean;

  @Column({ name: 'allow_transgender', type: 'boolean', default: true })
  allowTransgender!: boolean;

  @Column({ name: 'allow_govt_home', type: 'boolean', default: false })
  allowGovtHome!: boolean;

  @Column({ name: 'allow_nominees', type: 'boolean', default: true })
  allowNominees!: boolean;

  /**
   * Specific list of allowed nominee codes (e.g., ['LAKSHADWEEP', 'KLM'])
   * If null/empty, all valid nominees are allowed on-demand.
   */
  @Column({ type: 'simple-array', nullable: true })
  allowedNomineeCodes!: string[] | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
