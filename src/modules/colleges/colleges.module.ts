import { Module } from '@nestjs/common';
import { CollegeController } from './controllers/colleges.controller';
import { CollegeService } from './services/colleges.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { College } from './entities/college.entity';
import { UserModule } from '../users/users.module';
import { MailServices } from '../mail/mail.service';
import { CollegeCourse } from './entities/college-course.entity';
import { Course } from '../courses/entities/course.entity';

@Module({
  imports: [TypeOrmModule.forFeature([College,CollegeCourse,Course]), UserModule],
  controllers: [CollegeController],
  providers: [CollegeService,MailServices],
  exports: [CollegeService],
})
export class CollegesModule {}
