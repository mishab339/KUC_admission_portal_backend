import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UseGuards } from '@nestjs/common';
import { ApplicationOwnerGuard } from '@/modules/auth/guards/application-owner.guard';
import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ReservationService } from '@/modules/reservation/services/reservation.service';

@Controller('reservation')
export class ReservationController {
  constructor(private readonly reservationService: ReservationService) {}

  @Get('/:applicationId')
  @Roles(UserRole.ADMIN, UserRole.SECTION, UserRole.APPLICANT)
  @Permissions(PermissionModule.APPLICATIONS, PermissionAction.VIEW)
  @UseGuards(ApplicationOwnerGuard)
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
