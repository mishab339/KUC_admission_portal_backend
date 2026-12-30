import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { AdmissionFeeReportDto, PaymentReportDto } from './dto/payment-report.dto';
import { PaymentReportService } from './services/payment-report.service';

@ApiTags('Section payment monitoring')
@ApiBearerAuth('JWT-auth')
@Roles(UserRole.SECTION)
@Permissions(PermissionModule.PAYMENTS, PermissionAction.VIEW)
@Controller('section/payments')
export class SectionPaymentController {
  constructor(private readonly reports: PaymentReportService) {}

  @Get('registration-fees')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Monitor UG registration fees by application and payment attempt',
    description:
      'Requires payments.view. Includes applications without an order. Amounts are in paise. The paid order count is per application across all attempts. Shared references also appear in admission fees.',
  })
  registrationFees(@Query() filters: PaymentReportDto) {
    return this.reports.list(filters);
  }

  @Get('admission-fees')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'View UG admission fee records by original payment order',
    description:
      'Requires payments.view. Shows original order and current admission separately. The account fee count excludes failed attempts.',
  })
  admissionFees(@Query() filters: AdmissionFeeReportDto) {
    return this.reports.admissionFees(filters);
  }
}
