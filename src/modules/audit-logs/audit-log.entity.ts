import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('audit_logs')
@Index(['createdAt', 'id'])
@Index(['outcome', 'createdAt'])
@Index(['actorId', 'createdAt'])
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  actorId!: string | null;

  @Column({ length: 32 })
  role!: string;

  @Column({ length: 100 })
  module!: string;

  @Column({ length: 150 })
  action!: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  targetId!: string | null;

  @Column({ type: 'varchar', length: 45, nullable: true })
  ipAddress!: string | null;

  @Column({ type: 'int', nullable: true })
  statusCode!: number | null;

  @Column({ length: 16 })
  outcome!: 'success' | 'failed' | 'denied' | 'interrupted';

  @CreateDateColumn({ name:'created_at' })
  createdAt!: Date;
}
