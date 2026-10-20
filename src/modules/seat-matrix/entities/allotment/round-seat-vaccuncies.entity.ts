import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { AllotmentRound } from '@/modules/seat-matrix/entities/allotment/allotment-round.entity';
import { RoundSeatVacancyItem } from '@/modules/seat-matrix/entities/allotment/rounde-seat-vacancy-item.entity';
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

@Entity('round_seat_vacancies')
@Unique(['roundId', 'collegeCourseId'])
export class RoundSeatVacancy {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'round_id', type: 'uuid' })
  @Index()
  roundId!: string;

  @ManyToOne(() => AllotmentRound, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'round_id' })
  round!: AllotmentRound;

  @Column({ name: 'college_course_id', type: 'uuid' })
  @Index()
  collegeCourseId!: string;

  @ManyToOne(() => CollegeCourse, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'college_course_id' })
  collegeCourse!: CollegeCourse;

  @Column({ name: 'base_seat_matrix_id', type: 'uuid' })
  baseSeatMatrixId!: string;

  /** Total original sanctioned capacity snapshot */
  @Column({ type: 'int' })
  sanctionedSeats!: number;
  /** Vacancies open for allocation when this round begins */
  @Column({ type: 'int', default: 0 })
  openingVacancies!: number;
  /** Seats allotted in this round */
  @Column({ type: 'int', default: 0 })
  allottedSeats!: number;
  /** Permanently confirmed admissions */
  @Column({ type: 'int', default: 0 })
  confirmedAdmissions!: number;
  /** Temporary admissions (students who accepted but are waiting for higher options) */
  @Column({ type: 'int', default: 0 })
  temporaryAdmissions!: number;
  /** Remaining unfilled seats at the end of the round */
  @Column({ type: 'int', default: 0 })
  closingVacancies!: number;

  @OneToMany(() => RoundSeatVacancyItem, (item) => item.roundSeatVacancy, {
    cascade: true,
    eager: true,
  })
  items!: RoundSeatVacancyItem[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

