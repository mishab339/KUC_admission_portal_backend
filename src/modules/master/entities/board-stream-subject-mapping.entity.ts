// // src/modules/academic/entities/boards-stream-subject-mapping.entity.ts
// import {
//   Entity,
//   PrimaryGeneratedColumn,
//   Column,
//   ManyToOne,
//   JoinColumn,
// } from 'typeorm';
// import { BoardStreamMapping } from './board-stream-mapping.entity';
// import { SubjectMaster } from './subject.entity';
// import { BoardStreamSectionConfig } from './board-stream-section-config.entity';

// export enum SubjectPart {
//   PART_1 = 'PART_1',
//   PART_2 = 'PART_2',
//   PART_3 = 'PART_3',
// }

// @Entity('boards_stream_subject_mapping')
// export class BoardsStreamSubjectMapping {
//   @PrimaryGeneratedColumn('increment')
//   id!: number;

//   @Column({ name: 'board_stream_id', type: 'uuid' })
//   boardStreamId!: string;

//   @Column({ name: 'subject_id', type: 'int' })
//   subjectId!: number;

//   @Column({
//     name: 'part_number',
//     type: 'enum',
//     enum: SubjectPart,
//   })
//   partNumber!: SubjectPart;

//   @Column({
//     name: 'total_mark',
//     type: 'decimal',
//     precision: 10,
//     scale: 2,
//     transformer: {
//       to: (value: number) => value,
//       from: (value: string) => parseFloat(value),
//     },
//   })
//   totalMark!: number;

//   @Column({ name: 'is_optional', type: 'boolean', default: false })
//   isOptional!: boolean;

//   @ManyToOne(() => BoardStreamMapping, (bsm) => bsm.subjectMappings, {
//     onDelete: 'CASCADE',
//   })
//   @JoinColumn({ name: 'board_stream_id' })
//   boardStream!: BoardStreamMapping;

//   @ManyToOne(() => SubjectMaster, (sub) => sub.boardStreamMappings, {
//     onDelete: 'RESTRICT',
//   })
//   @JoinColumn({ name: 'subject_id' })
//   subject!: SubjectMaster;

//   // Inside your existing boards_stream_subject_mapping.entity.ts file:
//   @Column({ name: 'section_config_id', type: 'uuid' })
//   sectionConfigId!: string;

//   @ManyToOne(
//     () => BoardStreamSectionConfig,
//     (config) => config.subjectMappings,
//     { onDelete: 'RESTRICT' },
//   )
//   @JoinColumn({ name: 'section_config_id' })
//   sectionConfig!: BoardStreamSectionConfig;
// }

// src/modules/academic/entities/boards-stream-subject-mapping.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { BoardStreamSectionConfig } from './board-stream-section-config.entity';
import { SubjectMaster } from './subject.entity';

@Entity('boards_stream_subject_mappings')
export class BoardsStreamSubjectMapping {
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
  @ManyToOne(
    () => BoardStreamSectionConfig,
    (config) => config.subjectMappings,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn({ name: 'section_config_id' })
  sectionConfig!: BoardStreamSectionConfig;

  @ManyToOne(() => SubjectMaster, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'subject_id' })
  subject!: SubjectMaster;
}
