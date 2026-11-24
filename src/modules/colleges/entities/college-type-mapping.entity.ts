import {
  Entity,
  Unique,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { CollegeType } from '@/modules/colleges/entities/college-type.entity';
import { College } from '@/modules/colleges/entities/college.entity';

@Entity('college_type_mappings')
@Unique(['collegeId', 'collegeTypeId'])
export class CollegeTypeMapping {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  collegeId!: string;

  @Column('uuid')
  collegeTypeId!: string;

  @ManyToOne(() => College, (college) => college.typeMapping)
  @JoinColumn({ name: 'college_id' })
  college!: College;

  @ManyToOne(() => CollegeType)
  @JoinColumn({ name: 'college_type_id' })
  collegeType!: CollegeType;
}
