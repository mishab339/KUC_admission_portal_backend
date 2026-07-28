// src/modules/academic/entities/board-stream-section-config.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { BoardStreamMapping } from './board-stream-mapping.entity';
import { BoardsStreamSubjectMapping } from './board-stream-subject-mapping.entity';

@Entity('board_stream_section_configs')
export class BoardStreamSectionConfig {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ name: 'board_stream_id', type: 'int' })
  boardStreamId!: number; // Foreign key linking back to the specific Board-Stream combination

  @Column({ name: 'section_name', type: 'varchar', length: 100 })
  sectionName!: string; // e.g., "Part I: English", "Part II: Languages", "Electives"

  @Column({ name: 'section_key', type: 'varchar', length: 50 })
  sectionKey!: string; // Machine-readable key for code/UI routing (e.g., "PART_1", "CORE")

  @Column({ name: 'display_order', type: 'int', default: 1 })
  displayOrder!: number; // Controls vertical layout arrangement in the UI form

  @Column({ name: 'min_subject', type: 'int', default: 1 })
  minSubject!: number; // Minimum selections required in this specific UI box

  @Column({ name: 'max_subject', type: 'int', default: 1 })
  maxSubject!: number; // Maximum selections allowed in this specific UI box

  @Column({ name: 'is_required', type: 'boolean', default: true })
  isRequired!: boolean; // Indicates if this whole block can be skipped completely

  // -- Relations --
  @ManyToOne(() => BoardStreamMapping, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'board_stream_id' })
  boardStream!: BoardStreamMapping;

  @OneToMany(
    () => BoardsStreamSubjectMapping,
    (mapping) => mapping.sectionConfig,
  )
  subjectMappings!: BoardsStreamSubjectMapping[];
}
