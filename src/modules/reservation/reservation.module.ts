import { Module } from '@nestjs/common';
import { ReservationController } from '@/modules/reservation/controllers/reservation.controller';
import { ReservationService } from '@/modules/reservation/services/reservation.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ApplicantReservation])],
  controllers: [ReservationController],
  providers: [ReservationService],
  exports: [ReservationService],
})
export class ReservationModule {}
