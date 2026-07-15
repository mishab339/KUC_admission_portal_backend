// src/applicant/entities/application-draft.entity.ts
import {
  Entity,
  PrimaryColumn,
  Column,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { IDraftPayload } from '../interfaces/draft-payload.interface';
import { User } from '../../users/entities/user.entity';

@Entity('application_drafts')
export class ApplicationDraftEntity {
  // Since user_id is the primary key and a foreign key, we use @PrimaryColumn
  @PrimaryColumn({ name: 'user_id' })
  userId!: number;

  @Column({ name: 'form_step', length: 50 })
  formStep!: string;

  // We map the native MySQL JSON type directly using our strict structural interface
  @Column({ type: 'json', name: 'draft_payload' })
  draftPayload!: IDraftPayload;

  // Automatically manages the dynamic update timestamps via TypeORM engine hooks
  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
  })
  updatedAt!: Date;

  // Enforces the standard 1:1 matching mapping to users table with cascading deletions
  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: User;
}
