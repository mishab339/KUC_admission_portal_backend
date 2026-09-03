import { Module } from '@nestjs/common';
import { ApplicantService } from './applicant.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantController } from './applicant.controller';
import { ApplicantProfile } from './entities/applicant-profile.entity';
import { State } from '../location/entities/state.entity';
import { District } from '../location/entities/district.entity';
import { AcademicModule } from '../academics/academics.module';
import { ReservationModule } from '../reservation/reservation.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([ApplicantProfile, State, District]),
    AcademicModule,
    ReservationModule,
  ],
  controllers: [ApplicantController],
  providers: [ApplicantService],
  exports: [ApplicantService],
})
export class ApplicantModule {}
