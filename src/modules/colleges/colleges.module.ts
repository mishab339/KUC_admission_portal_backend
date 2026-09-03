import { Module } from '@nestjs/common';
import { CollegeController } from './controllers/colleges.controller';
import { CollegeService } from './services/colleges.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { College } from './entities/college.entity';
import { UserModule } from '../users/users.module';
import { MailServices } from '../mail/mail.service';
import { CollegeCourse } from './entities/college-course.entity';
import { Course } from '../courses/entities/course.entity';
import { CollegeType } from './entities/college-type.entity';
import { CollegeTypeMapping } from './entities/college-type-mapping.entity';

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
