import { Module } from '@nestjs/common';
import { ApplicantService } from '@/modules/applicant/applicant.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantController } from '@/modules/applicant/applicant.controller';
import { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import { State } from '@/modules/location/entities/state.entity';
import { District } from '@/modules/location/entities/district.entity';
import { AcademicModule } from '@/modules/academics/academics.module';
import { ReservationModule } from '@/modules/reservation/reservation.module';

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
