import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { AdmissionFeeReportDto } from './dto/payment-report.dto';
import { PaymentReportService } from './services/payment-report.service';

@ApiTags('Section payment monitoring')
@ApiBearerAuth('JWT-auth')
@Roles(UserRole.SECTION)
@Permissions(PermissionModule.PAYMENTS, PermissionAction.VIEW)
@Controller('section/payments')
export class SectionPaymentController {
  constructor(private readonly reports: PaymentReportService) {}

  @Get('admission-fees')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'View UG admission fee records by original payment order',
    description:
      'Requires payments.view. Failed attempts are shown separately from the current account fee.',
  })
  admissionFees(@Query() filters: AdmissionFeeReportDto) {
    return this.reports.admissionFees(filters);
  }
}
