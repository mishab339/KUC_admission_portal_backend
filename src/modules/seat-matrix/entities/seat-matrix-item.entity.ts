import { SeatMatrixTwo } from '@/modules/seat-matrix/entities/seat-matrices.entity';
import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('seat_matrix_items')
export class SeatMatrixItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'seat_matrix_id', type: 'uuid' })
  @Index()
  seatMatrixId!: string;

  @ManyToOne(() => SeatMatrixTwo, (matrix) => matrix.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'seat_matrix_id' })
  seatMatrix!: SeatMatrixTwo;

  @Column({ type: 'enum', enum: SeatQuotaCategory })
  quotaCategory!: SeatQuotaCategory;

  /** Theoretical percentage configured by University */
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0.0 })
  percentage!: number;

  /** Allocated whole integer seats */
  @Column({ type: 'int', default: 0 })
  allocatedSeats!: number;

  /** Current admitted count during live allotment rounds */
  @Column({ type: 'int', default: 0 })
  admittedSeats!: number;

  /** True if seat is created over and above the sanctioned strength */
  @Column({ type: 'boolean', default: false })
  isSupernumerary!: boolean;
  
  /** True if this seat is processed under CAP (Centralized Allotment Process) */
  @Column({ type: 'boolean', default: true })
  isCapSeat!: boolean;
}
