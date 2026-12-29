import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { SectionSubject } from '@/modules/academics/entities/plusTwo/section-subject.entity';

@Entity('subjects')
export class Subject {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({
    name: 'subject_code',
    type: 'varchar',
    length: 20,
    unique: true,
  })
  subjectCode!: string; // e.g., 'ENG', 'ENG_CORE', '101'

  @Column({ name: 'subject_name', type: 'varchar', length: 100, unique: true })
  subjectName!: string;

  @Column({ name: 'is_language', type: 'boolean', default: false })
  isLanguage!: boolean;

  @OneToMany(() => SectionSubject, (mapping) => mapping.subject)
  boardSection!: SectionSubject[];

  @Column({ name: 'group_codes', type: 'json', nullable: true })
  groupCodes!: string[] | null;

  @Column({
    name: 'equivalent_code',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  equivalentCode!: string | null;

  @Column({ name: 'is_active', type: 'tinyint', default: true })
  isActive!: boolean;
}
