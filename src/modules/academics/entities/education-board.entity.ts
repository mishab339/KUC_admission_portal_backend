// src/modules/academic/entities/educational-board.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { BoardStream } from './board-stream.entity';

@Entity('education_board')
export class EducationBoard {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 150 })
  name!: string;

  @Column({ name: 'total_subjects', type: 'int' })
  totalSubjects!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => BoardStream, (mapping) => mapping.board)
  streamMappings!: BoardStream[];
}
