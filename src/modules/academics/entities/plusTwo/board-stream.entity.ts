// src/modules/academic/entities/board-stream-mapping.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { EducationBoard } from '@/modules/academics/entities/plusTwo/education-board.entity';
import { AcademicStream } from '@/modules/academics/entities/plusTwo/academic-stream.entity';
import { BoardSection } from '@/modules/academics/entities/plusTwo/board-section.entity';

@Entity('board_stream')
export class BoardStream {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ name: 'board_id', type: 'int' })
  boardId!: number;

  @Column({ name: 'stream_id', type: 'int' })
  streamId!: number;

  @ManyToOne(() => EducationBoard, (board) => board.streamMappings, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'board_id' })
  board!: EducationBoard;

  @ManyToOne(() => AcademicStream, (stream) => stream.boardMappings, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'stream_id' })
  stream!: AcademicStream;

  @OneToMany(() => BoardSection, (sectionConfig) => sectionConfig.boardStream, {
    cascade: true,
  })
  boardSection!: BoardSection[];

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
}
