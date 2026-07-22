// src/modules/applications/entities/applicant-reservation.entity.ts
import {
  Entity,
  PrimaryColumn,
  Column,
  OneToOne,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Application } from './application.entity';
import { Religion } from '../../master/entities/religion.entity';
import { ReservationCategory } from '../../master/entities/reservation-category.entity';
import { Caste } from '../../master/entities/caste.entity';

@Entity('applicant_reservations')
export class ApplicantReservation {
  @PrimaryColumn({ name: 'application_id' })
  applicationId!: string;

  @Column({ name: 'religion_id' })
  religionId!: number;

  @Column({ name: 'category_id' })
  categoryId!: number;

  @Column({ name: 'caste_id' })
  casteId!: number;

  @Column({
    type: 'varchar',
    name: 'creamy_layer_category',
    default: 'not_applicable',
  })
  creamyLayerCategory!: string;

  @Column({ name: 'is_eligible_for_community_reservation', default: false })
  isEligibleForCommunityReservation!: boolean;

  @Column({ name: 'is_oec', default: false })
  isOec!: boolean;

  @Column({ name: 'is_pwbd', default: false })
  isPwbd!: boolean;

  @Column({ name: 'is_ews', default: false })
  isEws!: boolean;

  // Primary parent relationship
  @OneToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'application_id' })
  application!: Application;

  // Master Data Relationships
  @ManyToOne(() => Religion, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'religion_id' })
  religion: Religion = new Religion();

  @ManyToOne(() => ReservationCategory, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: ReservationCategory = new ReservationCategory();

  @ManyToOne(() => Caste, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'caste_id' })
  caste: Caste = new Caste();
}
