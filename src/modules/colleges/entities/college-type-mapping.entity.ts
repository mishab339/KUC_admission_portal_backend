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

  @Column({ type: 'uuid', name: 'college_id' })
  collegeId!: string;

  @Column({ type: 'uuid', name: 'college_type_id' })
  collegeTypeId!: string;

  @ManyToOne(() => College, (college) => college.typeMapping, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'college_id' })
  college!: College;

  @ManyToOne(() => CollegeType, (collegeType) => collegeType.collegeMapping, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'college_type_id' })
  collegeType!: CollegeType;
}
