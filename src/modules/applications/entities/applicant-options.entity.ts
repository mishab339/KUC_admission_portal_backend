// applicant-option.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { CollegeCourse } from '../../colleges/entities/college-course.entity';

@Entity('applicant_options')
@Unique(['applicationId', 'collegeCourseId'])
@Unique(['applicationId', 'priorityNumber'])
export class ApplicantOption {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string; // BigInt mapped as string in JS/TS to prevent precision loss

  @Column({ type: 'varchar', length: 36, nullable: false })
  @Index()
  applicationId!: string;

  @Column({ type: 'uuid', nullable: false })
  collegeCourseId!: string; // Matches CollegeCourse primary key type (UUID)

  @ManyToOne(() => CollegeCourse, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'collegeCourseId' })
  collegeCourse!: CollegeCourse;

  @Column({ type: 'int', nullable: false })
  priorityNumber!: number;

  @Column({ type: 'boolean', default: true })
  isActive!: boolean;

  @CreateDateColumn({ type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updatedAt!: Date;
}