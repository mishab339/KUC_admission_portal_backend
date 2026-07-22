// src/modules/academic/entities/educational-board.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { BoardStreamMapping } from './board-stream-mapping.entity';


@Entity('educational_boards')
export class EducationalBoard {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 150 })
  name!: string;

  @Column({ name: 'total_subjects', type: 'int' })
  totalSubjects!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => BoardStreamMapping, (mapping) => mapping.board)
  streamMappings!: BoardStreamMapping[];
}
