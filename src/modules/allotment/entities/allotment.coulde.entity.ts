import {
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Column,
  VersionColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum RoundStatus {
  DRAFT = 'DRAFT', //     seat snapshot being prepared
  LOCKED = 'LOCKED', //   inputs frozen and hashed, ready to run
  RUNNING = 'RUNNING', // worker executing
  COMPUTED = 'COMPUTED', // result stored, not visible to students
  PUBLISHED = 'PUBLISHED', // visible, response window open
  CLOSED = 'CLOSED', //   responses processed, next round may be prepared
  FAILED = 'FAILED',
}

export enum StudentAction {
  PENDING = 'PENDING',
  CONFIRM = 'CONFIRM', // accepts the seat and exits the process
  HOLD = 'HOLD', //       keeps the seat, stays in the race for better options
  REJECT = 'REJECT', //   leaves the process
  NO_RESPONSE = 'NO_RESPONSE', // set when the window closes; treated as REJECT
}

export enum AllotmentOutcome {
  NEW = 'NEW',
  UPGRADED = 'UPGRADED',
  RETAINED = 'RETAINED',
}

/** One allotment run. Everything that can change the result is pinned here. */
@Entity('allotment_round')
@Index(['cycleCode', 'roundNo'], { unique: true })
export class AllotmentRound {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  /** Admission cycle, e.g. "FYUGP-2025-26". */
  @Column({ length: 32 })
  cycleCode!: string;

  @Column({ type: 'tinyint', unsigned: true })
  roundNo!: number;

  @Column({ type: 'enum', enum: RoundStatus, default: RoundStatus.DRAFT })
  status!: RoundStatus;

  /** RankListRun the engine reads. Ranklist is round-invariant, so usually the same for all rounds. */
  @Column({ type: 'int', unsigned: true })
  rankListRunId!: number;

  @Column({ type: 'char', length: 64, nullable: true })
  inputHash!: string | null;

  @Column({ type: 'char', length: 64, nullable: true })
  resultHash!: string | null;

  @Column({ type: 'datetime', nullable: true })
  responseOpensAt!: Date | null;

  @Column({ type: 'datetime', nullable: true })
  responseClosesAt!: Date | null;

  @Column({ type: 'json', nullable: true })
  stats!: Record<string, unknown> | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  createdBy!: string | null;

  /** Must differ from createdBy: publishing is a four-eyes step. */
  @Column({ type: 'varchar', length: 64, nullable: true })
  publishedBy!: string | null;

  @Column({ type: 'text', nullable: true })
  failureReason!: string | null;

  /** Optimistic lock for admin screens. */
  @VersionColumn()
  version!: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

/** Frozen seat matrix for a round: vacancies per course and quota. */
@Entity('allotment_round_seat')
@Index(['roundId', 'collegeCourseId', 'quota'], { unique: true })
export class AllotmentRoundSeat {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: 'int', unsigned: true })
  roundId!: number;

  @Column({ type: 'int', unsigned: true })
  collegeCourseId!: number;

  /** "MERIT" or a community code. */
  @Column({ length: 16 })
  quota!: string;

  @Column({ type: 'int', unsigned: true })
  capacity!: number;
}

/** What each student got in a round. Only allotted students have a row. */
@Entity('allotment_result')
@Index(['roundId', 'applicationId'], { unique: true })
@Index(['roundId', 'collegeCourseId'])
export class AllotmentResult {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: 'int', unsigned: true })
  roundId!: number;

  @Column({ type: 'int', unsigned: true })
  applicationId!: number;

  @Column({ type: 'int', unsigned: true })
  collegeCourseId!: number;

  /** 1-based position in the student's option list. */
  @Column({ type: 'tinyint', unsigned: true })
  optionPriority!: number;

  @Column({ length: 16 })
  quota!: string;

  @Column({ type: 'int', unsigned: true })
  generalRank!: number;

  @Column({ type: 'enum', enum: AllotmentOutcome })
  outcome!: AllotmentOutcome;

  @Column({ type: 'enum', enum: StudentAction, default: StudentAction.PENDING })
  response!: StudentAction;

  @Column({ type: 'datetime', nullable: true })
  respondedAt!: Date | null;
}

/** Closing ranks per course and quota, shown to students and used for audits. */
@Entity('allotment_course_summary')
@Index(['roundId', 'collegeCourseId', 'quota'], { unique: true })
export class AllotmentCourseSummary {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: 'int', unsigned: true })
  roundId!: number;

  @Column({ type: 'int', unsigned: true })
  collegeCourseId!: number;

  @Column({ length: 16 })
  quota!: string;

  @Column({ type: 'int', unsigned: true })
  capacity!: number;

  @Column({ type: 'int', unsigned: true })
  filled!: number;

  @Column({ type: 'int', unsigned: true, nullable: true })
  closingRank!: number | null;
}

/** Append-only audit log and outbox (notifications read from here). Never update or delete. */
@Entity('allotment_event')
@Index(['roundId', 'type'])
@Index(['applicationId'])
export class AllotmentEvent {
  @PrimaryGeneratedColumn({ unsigned: true })
  id!: number;

  @Column({ type: 'int', unsigned: true, nullable: true })
  roundId!: number | null;

  @Column({ type: 'int', unsigned: true, nullable: true })
  applicationId!: number | null;

  @Column({ length: 48 })
  type!: string;

  @Column({ type: 'json', nullable: true })
  payload!: Record<string, unknown> | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  actor!: string | null;

  /** Set by the notification worker once the outbox row is delivered. */
  @Column({ type: 'datetime', nullable: true })
  dispatchedAt!: Date | null;

  @CreateDateColumn()
  createdAt!: Date;
}
