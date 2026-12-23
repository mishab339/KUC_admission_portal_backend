import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { BoardSection } from '@/modules/academics/entities/plusTwo/board-section.entity';

@Entity('section')
export class Section {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({
    name: 'section_name',
    type: 'varchar',
    length: 100,
    unique: true,
  })
  sectionName!: string;

  @Column({
    name: 'code',
    update: false,
    type: 'varchar',
    length: 50,
    unique: true,
  })
  code!: string;

  @Column({
    name: 'display_order',
    type: 'int',
    default: 1,
  })
  displayOrder!: number;

  @Column({
    name: 'is_active',
    type: 'boolean',
    default: true,
  })
  isActive!: boolean;

  @OneToMany(() => BoardSection, (boardSection) => boardSection.section)
  boardSections!: BoardSection[];
}
