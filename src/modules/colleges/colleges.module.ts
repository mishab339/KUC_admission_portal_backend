import { Module } from '@nestjs/common';
import { CollegeController } from '@/modules/colleges/controllers/colleges.controller';
import { CollegeService } from '@/modules/colleges/services/colleges.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { College } from '@/modules/colleges/entities/college.entity';
import { UserModule } from '@/modules/users/users.module';
import { MailServices } from '@/modules/mail/mail.service';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Course } from '@/modules/courses/entities/course.entity';
import { CollegeType } from '@/modules/colleges/entities/college-type.entity';
import { CollegeTypeMapping } from '@/modules/colleges/entities/college-type-mapping.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      College,
      CollegeCourse,
      Course,
      CollegeType,
      CollegeTypeMapping,
    ]),
    UserModule,
  ],
  controllers: [CollegeController],
  providers: [CollegeService, MailServices],
  exports: [CollegeService],
})
export class CollegesModule {}
