// src/modules/academic/entities/board-stream-mapping.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { EducationBoard } from './education-board.entity';
import { AcademicStream } from './academic-stream.entity';
import { BoardStreamSection } from './board-stream-section.entity';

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

  @OneToMany(
    () => BoardStreamSection,
    (sectionConfig) => sectionConfig.boardStream,
    { cascade: true },
  )
  sectionConfigs!: BoardStreamSection[];
}
