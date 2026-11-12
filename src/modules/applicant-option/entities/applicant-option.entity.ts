import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Unique,
  OneToOne,
} from 'typeorm';
import { Application } from '@/modules/applications/entities/application.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';

@Entity('applicant_options')
// @Index(['applicationId', 'priorityNumber'], { unique: true }) // Ensures unique 1..20 priority rank per applicant
@Index(['applicationId', 'collegeCourseId'], { unique: true }) // Prevents selecting the exact same college course twice
@Unique('UQ_applicant_option_active_priority', [
  'applicationId',
  'priorityIfActive',
])
export class ApplicantOption {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ name: 'college_course_id', type: 'uuid' })
  collegeCourseId!: string;

  @Column({ name: 'priority_number', type: 'int' })
  priorityNumber!: number; // Student preference rank (1 to 20)

  @Column({ name: 'is_active', type: 'boolean' })
  isActive!: boolean;

  /**
   * Generated column — defined and maintained entirely by the database
   * (see migration). Never write to it directly; TypeORM treats it as
   * read-only (`insert: false, update: false`, no explicit type coercion
   * needed since MySQL computes it).
   */

  // # ENABLE IT IN PRODUCTION

  // @Column({
  //   type: 'int',
  //   nullable: true,
  //   insert: false,
  //   update: false,
  //   select: true,
  // })
  // priorityIfActive!: number | null;

  // # DISABLE IT IN PRODUCTIONP
  @Column({
    type: 'int',
    nullable: true,
    asExpression: 'CASE WHEN is_active = 1 THEN priority_number  ELSE NULL END',
    generatedType: 'STORED',
  })
  priorityIfActive!: number;

  @Column({ type: 'uuid', nullable: true })
  createdBy!: string | null;

  @Column({ type: 'uuid', nullable: true })
  updatedBy!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date | null;
  // --- Relationships ---

  @ManyToOne(() => Application, (app) => app.options, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  @ManyToOne(() => CollegeCourse, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'college_course_id' })
  collegeCourse!: CollegeCourse;

  @OneToOne(() => ApplicantIndex, (index) => index.applicantOption, {
    cascade: true,
  })
  applicantIndex!: ApplicantIndex;
}
