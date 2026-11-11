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
import { District } from '@/modules/location/entities/district.entity';
// import { CountryEntity } from '@/modules/location/entities/countries.entity';

@Entity('states')
export class State {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Index({ unique: true })
  @Column({ name: 'state_name', length: 100, nullable: false })
  stateName!: string; // e.g., 'Kerala', 'Karnataka', 'Tamil Nadu'

  @OneToMany(() => District, (d) => d.state)
  district!: District[];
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
