import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { CorrectionRequest } from './correction-request.entity';

@Entity('correction_request_items')
export class CorrectionRequestItem {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'correction_request_id' })
  correctionRequestId!: string;

  @ManyToOne(() => CorrectionRequest, (req) => req.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'correction_request_id' })
  correctionRequest!: CorrectionRequest;

  // The field targeted for correction (e.g., 'dob', 'percentage_12th', 'caste_category')
  @Column({ type: 'varchar', length: 100 })
  fieldName!: string;

  // Snapshot of data prior to change
  @Column({ type: 'text', nullable: true })
  oldValue!: string | null;

  // Value requested by student / updated by staff
  @Column({ type: 'text', nullable: true })
  requestedValue!: string | null;

  // Status per field if granular approval is needed
  @Column({ type: 'boolean', default: false })
  isApplied!: boolean;
}
