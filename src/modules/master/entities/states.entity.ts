// src/master/entities/state.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { DistrictEntity } from './district.entity';
// import { CountryEntity } from './countries.entity';

@Entity('master_states')
export class StateEntity {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Index({ unique: true })
  @Column({ name: 'state_name', length: 100, nullable: false })
  stateName!: string; // e.g., 'Kerala', 'Karnataka', 'Tamil Nadu'

  @OneToMany(() => DistrictEntity, (d) => d.state)
  district!: DistrictEntity[];
  // @Column({ name: 'country_id', nullable: false })
  // countryId!: number;

  // @ManyToOne(() => CountryEntity, (country) => country.states, {
  //   onDelete: 'CASCADE',
  // })
  // @JoinColumn({ name: 'country_id' })
  // country!: CountryEntity;

  @Column({ name: 'is_active', default: true })
  isActive!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp', select: false })
  createdAt!: Date;
}
