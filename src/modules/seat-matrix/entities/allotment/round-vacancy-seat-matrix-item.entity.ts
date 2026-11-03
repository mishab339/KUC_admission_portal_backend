import { RoundSeatVacancy } from '@/modules/seat-matrix/entities/allotment/round-vacancy-seat-matrix.entity';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';

@Entity('round_seat_vacancy_items')
export class RoundSeatVacancyItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'round_seat_vacancy_id', type: 'uuid' })
  @Index()
  roundSeatVacancyId!: string;

  @Column({ type: 'enum', enum: SeatQuotaCategory })
  quotaCategory!: SeatQuotaCategory;

  /** Base original seats configured in the immutable Seat Matrix */
  @Column({ type: 'int', default: 0 })
  sanctionedSeats!: number;

  /** Vacancy available for this quota at the START of the round */
  @Column({ type: 'int', default: 0 })
  openingVacancies!: number;

  /** Number of students allotted to this quota in this round */
  @Column({ type: 'int', default: 0 })
  allottedSeats!: number;

  /** Admissions confirmed by fee payment / verification */
  @Column({ type: 'int', default: 0 })
  admittedSeats!: number;

  /** Candidates who moved to a higher preference college, vacating this quota */
  @Column({ type: 'int', default: 0 })
  vacatedByUpwardShift!: number;

  /** Non-reported or cancelled allotments */
  @Column({ type: 'int', default: 0 })
  forfeitedSeats!: number;

  /** Seats added via de-reservation (e.g., unfilled ST converted to SC or Open) */
  @Column({ type: 'int', default: 0 })
  convertedIn!: number;

  /** Seats surrendered via de-reservation to another quota */
  @Column({ type: 'int', default: 0 })
  convertedOut!: number;

  /** Final vacancies remaining at the END of the round */
  @Column({ type: 'int', default: 0 })
  closingVacancies!: number;

  @Column({ type: 'boolean', default: false })
  isSupernumerary!: boolean;

  @ManyToOne(() => RoundSeatVacancy, (v) => v.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'round_seat_vacancy_id' })
  roundSeatVacancy!: RoundSeatVacancy;
}
