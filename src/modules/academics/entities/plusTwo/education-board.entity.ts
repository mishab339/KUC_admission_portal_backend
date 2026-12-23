// src/modules/academic/entities/educational-board.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { BoardStream } from '@/modules/academics/entities/plusTwo/board-stream.entity';

@Entity('education_board')
export class EducationBoard {
@Column({name:'requires_recognition_certificate',type:'boolean',default:true})
requiresRecognitionCertificate!:boolean;
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 50, unique: true, update: false })
  code!: string;

  @Column({ type: 'varchar', length: 150 })
  name!: string;

  @Column({ name: 'total_subjects', type: 'int' })
  totalSubjects!: number;

  @Column({ name: 'max_marks', type: 'int', default: 1200 })
  maxMarks!: number; // e.g., 500 for CBSE, 600 or 1200 for State HSE

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @OneToMany(() => BoardStream, (mapping) => mapping.board)
  streamMappings!: BoardStream[];
}
