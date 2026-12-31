import type { CollegeStaffDetailsDto } from '../dto/college-staff-details.dto';
import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
import { CollegeType } from '@/modules/colleges/enums/college-type.enum';
import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
import { Course } from '@/modules/courses/entities/course.entity';
import { Department } from '@/modules/colleges/entities/department.entity';
import { User } from '@/modules/users/entities/user.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { State } from '@/modules/location/entities/state.entity';
import { District } from '@/modules/location/entities/district.entity';
import { CollegeTypeMapping } from '@/modules/colleges/entities/college-type-mapping.entity';

@Entity('colleges')
@Index(['districtId', 'taluk'])
export class College {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid', nullable: true })
  userId!: string | null;

  @Column({ unique: true, length: 50 })
  collegeCode!: string;

  @Column({ length: 255 })
  @Index()
  collegeName!: string;

  @Column({ type: 'text' })
  collegeAddress!: string;

  @Column({ type: 'enum', enum: CollegeCategory })
  collegeCategory!: CollegeCategory;

  @Column({ name: 'district_id' })
  @Index()
  districtId!: number;

  @Column({ length: 250 })
  @Index()
  taluk!: string;

  @Column({ length: 50 })
  pincode!: string;

  @Column({ name: 'state_id' })
  @Index()
  stateId!: number;

  @Column({ default: false })
  isInCap!: boolean;

  @Column({ type: 'enum', enum: CollegeCommunityCategory })
  communityCategory!: CollegeCommunityCategory;

  @Column({
    name: 'managing_community_caste_ids',
    type: 'json',
    nullable: true,
  })
  managingCommunityCasteIds!: number[] | null;

  @Column({ length: 20, nullable: true })
  contactNumber!: string;

  @Column({ name: 'staff_contacts', type: 'json', nullable: true, select: false })
  staffContacts!: Omit<CollegeStaffDetailsDto, 'collegePhone' | 'collegeEmail'> | null;

  @Column({ length: 255, unique: true })
  email!: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  websiteUrl!: string | null;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  logoUrl!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  imageUrl!: string | null;

  @Column({ default: true })
  isActive!: boolean;

  @Column({ default: false })
  isAdmissionOpen!: boolean;

  @Column({ type: 'date', nullable: true })
  admissionStartDate?: Date | null;

  @Column({ type: 'date', nullable: true })
  admissionEndDate?: Date | null;

  @Column({ type: 'uuid', nullable: true })
  createdBy!: string | null;

  @Column({ type: 'uuid', nullable: true })
  updatedBy!: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt!: Date | null;

  @ManyToOne(() => User, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'created_by' })
  createdByUser?: User;

  @ManyToOne(() => User, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'updated_by' })
  updatedByUser?: User;

  @OneToOne(() => User, (user) => user.college, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'user_id' })
  user!: User;

  @ManyToOne(() => State, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'state_id' })
  state!: State;

  @ManyToOne(() => District, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'district_id' })
  district!: District;

  @OneToMany(() => CollegeTypeMapping, (mapping) => mapping.college)
  typeMapping!: CollegeTypeMapping[];

  @ManyToMany(() => Department, (department) => department.colleges, {
    nullable: true,
  })
  @JoinTable({
    name: 'college_department',
    joinColumn: { name: 'college_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'department_id', referencedColumnName: 'id' },
  })
  departments?: Department[];

  @OneToMany(() => CollegeCourse, (collegeCourses) => collegeCourses.college)
  collegeCourses!: CollegeCourse[];
}
