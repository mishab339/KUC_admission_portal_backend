import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('application_sequences')
export class ApplicationSequence {
  @PrimaryColumn()
  year!: number;

  @Column({
    name: 'current_value',
    type: 'bigint',
    default: 0,
  })
  currentValue!: number;
}
