// src/modules/applications/entities/applicant-weightage.entity.ts
import { Entity, PrimaryColumn, Column, OneToOne, JoinColumn } from 'typeorm';
import { Application } from './application.entity';

export enum WeightageType {
  NONE = 'NONE',
  NSS = 'NSS',
  NCC = 'NCC',
  SCOUTS = 'SCOUTS',
  EX_SERVICE = 'EX_SERVICE',
}

@Entity('applicant_weightage')
export class ApplicantWeightage {
  @PrimaryColumn({ name: 'application_id' })
  applicationId!: string;

  @Column({
    type: 'enum',
    enum: WeightageType,
    default: WeightageType.NONE,
    name: 'weightage_type',
  })
  weightageType!: WeightageType;

  @Column({
    type: 'varchar',
    length: 50,
    name: 'certificate_no',
    nullable: true,
  })
  certificateNo!: string | null;

  @OneToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;
}
