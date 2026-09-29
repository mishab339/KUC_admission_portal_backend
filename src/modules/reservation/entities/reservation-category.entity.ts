// src/modules/master-data/entities/reservation-category.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Religion } from '@/modules/reservation/entities/religion.entity';
import { Caste } from '@/modules/reservation/entities/caste.entity';

@Entity('reservation_categories')
export class ReservationCategory {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 100, nullable: false })
  name!: string;

  @Column({ type: 'varchar', length: 20, unique: true, nullable: false })
  code!: string;

//   @Column({ type: 'int', name: 'parent_id', nullable: true })
//   parentId!: number | null;

  @Column({ type: 'int', name: 'religion_id', nullable: true })
  religionId!: number | null;

  @Column({ type: 'boolean', default: false, name: 'is_layer_independent' })
  isLayerIndependent: boolean = false;

  @Column({ type: 'boolean', default: true, name: 'is_active' })
  isActive: boolean = false;

// Self-referencing relationship for category hierarchies
//   @ManyToOne(
//     () => ReservationCategory,
//     (category) => category.childCategories,
//     { onDelete: 'SET NULL' },
//   )
//   @JoinColumn({ name: 'parent_id' })
//   parentCategory: ReservationCategory | null = new ReservationCategory();

//   @OneToMany(() => ReservationCategory, (category) => category.parentCategory)
//   childCategories: ReservationCategory[] = [];

  // Optional relationship to Religion
  @ManyToOne(() => Religion, (religion) => religion.reservationCategories, {
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'religion_id' })
  religion!: Religion;

  @OneToMany(() => Caste, (caste) => caste.category)
  castes!: Caste[];
}
