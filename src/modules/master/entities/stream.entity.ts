// src/modules/academic/entities/stream-master.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { BoardStreamMapping } from './board-stream-mapping.entity';

@Entity('stream_master')
export class StreamMaster {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ name: 'stream_name', type: 'varchar', length: 100 })
  streamName!: string;

  @OneToMany(() => BoardStreamMapping, (mapping) => mapping.stream)
  boardMappings!: BoardStreamMapping[];
}
