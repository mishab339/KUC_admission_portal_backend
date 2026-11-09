// src/master/entities/district.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { State } from '@/modules/location/entities/state.entity';

@Entity('districts')
@Index(['districtName', 'stateId'], { unique: true })
export class District {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ name: 'district_name', length: 100, nullable: false })
  districtName!: string; // e.g., 'Kannur', 'Kozhikode', 'Wayanad'

  @Column({ name: 'state_id', nullable: false })
  stateId!: number;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @ManyToOne(() => State, (s) => s.district, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'state_id' })
  state!: State;
}
