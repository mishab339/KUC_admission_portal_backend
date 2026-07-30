// src/modules/academic/entities/boards-stream-subject-mapping.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { BoardStreamSection } from './board-stream-section.entity';
import { Subject } from './academic-subject.entity';

@Entity('boards_stream_subject')
export class BoardsStreamSubject {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  // 1. Link directly to the Section Configuration instead of the global BoardStream
  @Column({ name: 'section_config_id', type: 'int' })
  sectionConfigId!: number;

  @Column({ name: 'subject_id', type: 'int' })
  subjectId!: number;

  @Column({ name: 'total_mark', type: 'int', default: 100 })
  totalMark!: number;

  @Column({ name: 'is_optional', type: 'boolean', default: false })
  isOptional: boolean = false;

  // -- Relations --
  @ManyToOne(() => BoardStreamSection, (config) => config.subjectMappings, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'section_config_id' })
  sectionConfig!: BoardStreamSection;

  @ManyToOne(() => Subject, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'subject_id' })
  subject!: Subject;
}
