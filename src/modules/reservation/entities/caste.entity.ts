// src/modules/master-data/entities/caste.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';

@Entity('castes')
export class Caste {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 255, nullable: false })
  name!: string;

  @Column({ type: 'int', name: 'category_id', nullable: false })
  categoryId!: number;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean = false;

  // Strongly linked to a Reservation Category
  @ManyToOne(() => ReservationCategory, (category) => category.castes, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'category_id' })
  category!: ReservationCategory;
}
