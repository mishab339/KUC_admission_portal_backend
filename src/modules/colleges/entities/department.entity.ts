import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  ManyToMany,
} from 'typeorm';
import { Course } from '@/modules/courses/entities/course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
@Entity('departments')
export class Department {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  name!: string;

  @Column()
  code!: string;

  @Column({ type: 'text', nullable: true })
  description!: string;

  @Column({ nullable: true })
  headOfDepartment!: string;

  @Column({ nullable: true })
  email!: string;

  @Column({ nullable: true })
  phoneNumber!: string;

  @Column({ default: true })
  isActive!: boolean;

  @OneToMany(() => Course, (course) => course.department)
  courses!: Course[];

  @ManyToMany(() => College, (college) => college.departments,{cascade:false})
  colleges!: College[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
