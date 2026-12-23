// src/modules/academic/entities/boards-stream-subject-mapping.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { BoardSection } from '@/modules/academics/entities/plusTwo/board-section.entity';
import { Subject } from '@/modules/academics/entities/plusTwo/academic-subject.entity';

@Entity('section_subject')
export class SectionSubject {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  // 1. Link directly to the Section Configuration instead of the global BoardStream
  @Column({ name: 'board_section_id', type: 'int' })
  boardSectionId!: number;

  @Column({ name: 'subject_id', type: 'int' })
  subjectId!: number;

  @Column({ name: 'total_mark', type: 'int', default: 100 })
  totalMark!: number;

  @Column({ name: 'is_optional', type: 'boolean', default: false })
  isOptional: boolean = false;

  // -- Relations --
  @ManyToOne(() => BoardSection, (config) => config.sectionSubjects, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'board_section_id' })
  boardSection!: BoardSection;

  @ManyToOne(() => Subject, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'subject_id' })
  subject!: Subject;

  @Column({ name: 'is_compulsory', type: 'boolean', default: false })
  isCompulsory!: boolean;

  @Column({
    name: 'include_in_qualifying_total',
    type: 'boolean',
    default: true,
  })
  includeInQualifyingTotal!: boolean;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
}
