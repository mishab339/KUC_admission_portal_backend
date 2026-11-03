import { Module } from '@nestjs/common';
import { NomineeService } from './nominee.service';
import { NomineeController } from './nominee.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Nominee } from '@/modules/nominee/entities/nominee.entity';
import { IsCollegeCodeExistConstraint } from '@/modules/nominee/validator/is-college-code-exist.validator';
import { College } from '@/modules/colleges/entities/college.entity';

@Module({
  imports:[TypeOrmModule.forFeature([Nominee,College])],
  controllers: [NomineeController],
  providers: [NomineeService,IsCollegeCodeExistConstraint],
})
export class NomineeModule {}
