import { Religion } from './entities/religion.entity';
import { Caste } from './entities/caste.entity';
import { ReservationCategory } from './entities/reservation-category.entity';
import { CasteService } from './services/caste.service';
import { ReservationMasterService } from './services/reservation-master.service';
import { ReservationMasterController } from './controllers/caste.controller';
import { ReservationAdminController } from './controllers/reservation-admin.controller';
import { Module } from '@nestjs/common';
import { ReservationController } from '@/modules/reservation/controllers/reservation.controller';
import { ReservationService } from '@/modules/reservation/services/reservation.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ApplicantReservation, Religion, ReservationCategory, Caste])],
  controllers: [ReservationController, ReservationMasterController, ReservationAdminController],
  providers: [ReservationService, CasteService, ReservationMasterService],
  exports: [ReservationService],
})
export class ReservationModule {}
