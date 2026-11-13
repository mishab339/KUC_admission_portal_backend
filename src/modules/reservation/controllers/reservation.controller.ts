import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ReservationService } from '@/modules/reservation/services/reservation.service';

@Controller('reservation')
export class ReservationController {
  constructor(private readonly reservationService: ReservationService) {}

  @Get('/:applicationId')
  async getReservation(
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ) {
    const result =
      await this.reservationService.getApplicantReservation(applicationId);
    return {
      success: true,
      data: result,
    };
  }
}
