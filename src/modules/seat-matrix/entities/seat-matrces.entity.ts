import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { SeatMatrixItem } from '@/modules/seat-matrix/entities/seat-matrix-item.entity';
import { SeatMatrixStatus } from '@/modules/seat-matrix/enums/seat-matrix-status.enum';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

@Entity('seat_matrices_two')
@Unique(['collegeCourseId', 'academicYear'])
export class SeatMatrixTwo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'college_course_id', type: 'uuid' })
  @Index()
  collegeCourseId!: string;

  @ManyToOne(() => CollegeCourse, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'college_course_id' })
  collegeCourse!: CollegeCourse;

  @Column({ name: 'academic_year', length: 10, default: '2025-2026' })
  academicYear!: string;

  /** Total sanctioned intake as per University affiliation order */
  @Column({ type: 'int', default: 0 })
  sanctionedIntake!: number;

  /** Seats filled through Centralized Allotment Process (CAP) */
  @Column({ type: 'int', default: 0 })
  totalCapSeats!: number;

  /** Seats filled outside CAP (e.g., Management / Direct Community) */
  @Column({ type: 'int', default: 0 })
  totalNonCapSeats!: number;

  /** Total supernumerary seats created over and above sanctioned strength */
  @Column({ type: 'int', default: 0 })
  totalSupernumerarySeats!: number;

  @Column({
    type: 'enum',
    enum: SeatMatrixStatus,
    default: SeatMatrixStatus.DRAFT,
  })
  status!: SeatMatrixStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  approvedBy!: string | null;

  @Column({ type: 'timestamp', nullable: true })
  publishedAt!: Date | null;

  @OneToMany(() => SeatMatrixItem, (item) => item.seatMatrix, {
    cascade: true,
    eager: true,
  })
  items!: SeatMatrixItem[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
