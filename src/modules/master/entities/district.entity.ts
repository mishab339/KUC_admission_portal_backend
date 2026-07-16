// src/master/entities/district.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { StateEntity } from './states.entity';

@Entity('master_districts')
@Index(['districtName', 'stateId'], { unique: true })
export class DistrictEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'district_name', length: 100, nullable: false })
  districtName!: string; // e.g., 'Kannur', 'Kozhikode', 'Wayanad'

  @Column({ name: 'state_id', nullable: false })
  stateId!: number;

  @ManyToOne(() => StateEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'state_id' })
  state!: StateEntity;
}
