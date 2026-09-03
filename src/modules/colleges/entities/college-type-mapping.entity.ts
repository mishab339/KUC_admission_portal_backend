import {
  Entity,
  Unique,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { CollegeType } from './college-type.entity';
import { College } from './college.entity';

@Entity('college_type_mappings')
@Unique(['collegeId', 'collegeTypeId'])
export class CollegeTypeMapping {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column('uuid')
  collegeId!: string;

  @Column('uuid')
  collegeTypeId!: number;

  @ManyToOne(() => College, (college) => college.typeMapping)
  @JoinColumn({ name: 'collegeId' })
  college!: College;

  @ManyToOne(() => CollegeType)
  @JoinColumn({ name: 'collegeTypeId' })
  collegeType!: CollegeType;
}
