import { Module } from '@nestjs/common';
import { ApplicantService } from './applicant.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantController } from './applicant.controller';
import { ApplicantProfile } from './entities/applicant.entity';
import { State } from '../location/entities/state.entity';
import { District } from '../location/entities/district.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ApplicantProfile, State, District])],
  controllers: [ApplicantController],
  providers: [ApplicantService],
  exports: [ApplicantService],
})
export class ApplicantModule {}

