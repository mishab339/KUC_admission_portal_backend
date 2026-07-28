import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CollegeCourse } from '../../colleges/entities/college-course.entity';

// Separate Index Mark Table
@Entity('student_index_marks')
export class StudentIndexMark {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  applicationId!: string;

  @ManyToOne(() => CollegeCourse)
  collegeCourse!: CollegeCourse;

  @Column('float')
  calculatedIndexMark!: number;
}
