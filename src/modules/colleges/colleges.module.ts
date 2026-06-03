import { Module } from '@nestjs/common';
import { CollegeController } from './controllers/colleges.controller';
import { CollegeService } from './services/colleges.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { College } from './entities/college.entity';
import { UserModule } from '../users/users.module';

@Module({
  imports: [TypeOrmModule.forFeature([College]), UserModule],
  controllers: [CollegeController],
  providers: [CollegeService],
  exports: [CollegeService],
})
export class CollegesModule {}
