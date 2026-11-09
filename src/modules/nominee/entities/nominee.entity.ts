import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Unique,
} from 'typeorm';

export enum NomineeScope {
  ALL_COLLEGES = 'ALL_COLLEGES', // e.g., Lakshadweep, J&K, Andaman
  SPECIFIC_COLLEGES = 'SPECIFIC_COLLEGES', // e.g., KLM in Manjeswaram & Kasaragod; ULM in Brennen
}

export enum ValueType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
}

@Entity('nominee')
@Unique(['code', 'deletedAt'])
export class Nominee {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 50 })
  code!: string;
  // e.g. 'LAKSHADWEEP', 'JAMMU_KASHMIR', 'ANDAMAN_NICOBAR', 'KASHMIRI_MIGRANT', 'DEFENCE_CASUALTY', 'MANIPUR_STRIFE', 'KLM', 'ULM'

  @Column({ length: 200 })
  name!: string;
  // e.g. "Candidates Sponsored by Union Territory of Lakshadweep"

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ length: 255 })
  sponsoringAuthority!: string;
  // e.g. "Director of Education, Administration of UT of Lakshadweep"

  @Column({ length: 255 })
  documentRequired!: string;
  // e.g. "Sponsorship certificate issued by Lakshadweep Administration"

  @Column({ type: 'varchar', length: 50, default: NomineeScope.ALL_COLLEGES })
  scope!: NomineeScope;

  /** Comma-separated college codes or IDs if restricted (e.g. Brennen College for ULM) */
  @Column({ type: 'simple-array', nullable: true })
  eligibleCollegeCodes!: string[] | null;

  @Column({ type: 'varchar', length: 50, default: ValueType.FIXED })
  valueType!: ValueType;

  @Column({ type: 'float', default: 1 })
  seatsCount!: number;

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
