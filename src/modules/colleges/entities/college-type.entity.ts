import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { CollegeTypeMapping } from '@/modules/colleges/entities/college-type-mapping.entity';

@Entity('college_types')
export class CollegeType {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  code!: string;

  @Column()
  name!: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ default: true })
  isActive!: boolean;

  @OneToMany(() => CollegeTypeMapping, (mapping) => mapping.collegeType)
  collegeMapping!: CollegeTypeMapping[];
}
