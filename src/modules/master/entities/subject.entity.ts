// src/modules/academic/entities/subject-master.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { BoardsStreamSubjectMapping } from './board-stream-subject-mapping.entity';

@Entity('subject_master')
export class SubjectMaster {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ name: 'subject_name', type: 'varchar', length: 100, unique: true })
  subjectName!: string;

  @Column({ name: 'is_language', type: 'boolean', default: false })
  isLanguage!: boolean;

  @Column({
    name: 'total_mark',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => parseFloat(value),
    },
  })
  totalMark!: number;

  @OneToMany(() => BoardsStreamSubjectMapping, (mapping) => mapping.subject)
  boardStreamMappings!: BoardsStreamSubjectMapping[];
}
