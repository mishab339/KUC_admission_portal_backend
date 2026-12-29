import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';

import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';
import { BoardStream } from '@/modules/academics/entities/plusTwo/board-stream.entity';
import { EducationBoard } from '@/modules/academics/entities/plusTwo/education-board.entity';
import { Section } from '@/modules/academics/entities/plusTwo/section.entity';

@Entity('board_section')
export class BoardSection {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ name: 'board_id', type: 'int' })
  boardId!: number;

  @Column({
    name: 'board_stream_id',
    type: 'int',
    nullable: true,
  })
  boardStreamId!: number | null;

  @Column({ name: 'section_id', type: 'int' })
  sectionId!: number;

  @Column({
    name: 'display_order',
    type: 'int',
    default: 1,
  })
  displayOrder!: number;

  @Column({
    name: 'min_subject',
    type: 'int',
    default: 1,
  })
  minSubject!: number;

  @Column({
    name: 'max_subject',
    type: 'int',
    default: 1,
  })
  maxSubject!: number;



  @Column({
    name: 'is_selectable',
    type: 'boolean',
    default: false,
  })
  isSelectable!: boolean;

  @Column({ name: 'is_required', type: 'boolean', default: true })
  isRequired!: boolean;



  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @ManyToOne(() => EducationBoard, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'board_id' })
  board!: EducationBoard;

  @ManyToOne(() => BoardStream, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'board_stream_id' })
  boardStream!: BoardStream | null;

  @ManyToOne(() => Section, (section) => section.boardSections, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'section_id' })
  section!: Section;

  @OneToMany(
    () => SectionSubject,
    (sectionSubject) => sectionSubject.boardSection,
    {
      cascade: true,
    },
  )
  sectionSubjects!: SectionSubject[];
}
