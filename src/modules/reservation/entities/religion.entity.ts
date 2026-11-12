// src/modules/master-data/entities/religion.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';

@Entity('religions')
export class Religion {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 50, nullable: false })
  name!: string;

  @Column({ type: 'varchar', length: 20, unique: true, nullable: false })
  code!: string;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive!: boolean;

  @OneToMany(() => ReservationCategory, (category) => category.religion)
  reservationCategories!: ReservationCategory[];
}
