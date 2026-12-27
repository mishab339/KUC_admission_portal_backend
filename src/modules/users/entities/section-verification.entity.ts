import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('section_verifications')
@Index(['recipientId', 'createdAt'])
export class SectionVerification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 150 })
  title!: string;

  @Column({ length: 10 })
  type!: 'student' | 'college';

  @Column('uuid')
  requestedBy!: string;

  @Column('uuid')
  recipientId!: string;

  @Column()
  recipientName!: string;

  @CreateDateColumn()
  createdAt!: Date;

  @Column({ type: 'datetime', nullable: true })
  approvedAt!: Date | null;
}
