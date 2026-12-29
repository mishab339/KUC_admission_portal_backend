// src/modules/academic/entities/stream-master.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { BoardStream } from '@/modules/academics/entities/plusTwo/board-stream.entity';

@Entity('academic_stream')
export class AcademicStream {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 50, unique: true, update: false })
  code!: string;

  @Column({ name: 'stream_name', type: 'varchar', length: 100 })
  streamName!: string;

  @OneToMany(() => BoardStream, (mapping) => mapping.stream)
  boardMappings!: BoardStream[];

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;
}
