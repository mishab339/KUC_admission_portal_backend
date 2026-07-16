// src/master/entities/state.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  JoinColumn,
  ManyToOne,
} from 'typeorm';
// import { CountryEntity } from './countries.entity';

@Entity('master_states')
export class StateEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Index({ unique: true })
  @Column({ name: 'state_name', length: 100, nullable: false })
  stateName!: string; // e.g., 'Kerala', 'Karnataka', 'Tamil Nadu'

  // @Column({ name: 'country_id', nullable: false })
  // countryId!: number;

  // @ManyToOne(() => CountryEntity, (country) => country.states, {
  //   onDelete: 'CASCADE',
  // })
  // @JoinColumn({ name: 'country_id' })
  // country!: CountryEntity;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp', select: false })
  createdAt!: Date;
}
