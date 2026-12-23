import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum RoundType {
  TRIAL = 'TRIAL',
  FIRST_ALLOTMENT = 'FIRST_ALLOTMENT',
  SECOND_ALLOTMENT = 'SECOND_ALLOTMENT',
  THIRD_ALLOTMENT = 'THIRD_ALLOTMENT',
  SPECIAL_SC_ST = 'SPECIAL_SC_ST',
  SUPPLEMENTARY = 'SUPPLEMENTARY',
  SPOT_ADMISSION = 'SPOT_ADMISSION',
}

export enum RoundStatus {
  UPCOMING = 'UPCOMING',
  VACANCY_PREPARED = 'VACANCY_PREPARED', // Opening vacancies calculated
  ALLOTMENT_RUNNING = 'ALLOTMENT_RUNNING',
  ALLOTMENT_PUBLISHED = 'ALLOTMENT_PUBLISHED',
  REPORTING_OPEN = 'REPORTING_OPEN', // Students reporting to colleges
  REPORTING_CLOSED = 'REPORTING_CLOSED', // Admissions confirmed / forfeitures marked
  COMPLETED = 'COMPLETED',
}

@Entity('allotment_rounds')
@Index('UQ_ROUND_PER_YEAR', ['roundNumber'], { unique: true })
export class AllotmentRound {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'int' })
  roundNumber!: number; // 1, 2, 3, etc.

  @Column({ type: 'varchar' })
  roundType!: RoundType;

  @Column({ name: 'enable_sc_st_interchange', default: false })
  enableScStInterchange!: boolean;

  @Column({ name: 'enable_sebc_redistribution', default: false })
  enableSebcRedistribution!: boolean;

  @Column({ name: 'enable_reservation_conversion', default: false })
  enableReservationConversion!: boolean;

  @Column({
    name: 'notification_reference',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  notificationReference!: string | null;

  // @Column({ name: 'academic_year', length: 10, default: '2025-2026' })
  // academicYear!: string;

  @Column({ type: 'varchar' })
  status!: RoundStatus;

  @Column({ type: 'timestamp', nullable: true })
  reportingStartDate!: Date | null;

  @Column({ type: 'timestamp', nullable: true })
  reportingEndDate!: Date | null;

  @Column({name:'spot_starts_at',type:'datetime',nullable:true})
  spotStartsAt!: Date | null;

  @Column({name:'spot_ends_at',type:'datetime',nullable:true})
  spotEndsAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  // TypeORM automatically population/filters this column for soft removal
  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamp', nullable: true })
  deletedAt!: Date | null;
}
