// src/modules/academic/entities/board-stream-mapping.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { EducationalBoard } from './educational-board.entity';
import { StreamMaster } from './stream.entity';
import { BoardsStreamSubjectMapping } from './board-stream-subject-mapping.entity';
import { BoardStreamSectionConfig } from './board-stream-section-config.entity';
// import { StreamMaster } from './stream-master.entity';
// import { BoardsStreamSubjectMapping } from './boards-stream-subject-mapping.entity';

@Entity('board_stream_mapping')
export class BoardStreamMapping {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ name: 'board_id', type: 'int' })
  boardId!: number;

  @Column({ name: 'stream_id', type: 'int' })
  streamId!: number;

  @ManyToOne(() => EducationalBoard, (board) => board.streamMappings, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'board_id' })
  board!: EducationalBoard;

  @ManyToOne(() => StreamMaster, (stream) => stream.boardMappings, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'stream_id' })
  stream!: StreamMaster;

  // @OneToMany(
  //   () => BoardsStreamSubjectMapping,
  //   (subjectMap) => subjectMap.boardStream,
  // )
  // subjectMappings!: BoardsStreamSubjectMapping[];
  // CHANGED: BoardStream now connects to SectionConfigs instead of direct SubjectMappings
  @OneToMany(
    () => BoardStreamSectionConfig,
    (sectionConfig) => sectionConfig.boardStream,
    { cascade: true }
  )
  sectionConfigs!: BoardStreamSectionConfig[];
}
