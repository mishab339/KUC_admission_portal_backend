import { Controller, Get, Header, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { PaymentReportDto } from './dto/payment-report.dto';
import { PaymentReportService } from './services/payment-report.service';

@ApiTags('UG registration payment monitoring')
@ApiBearerAuth('JWT-auth')
@Roles(UserRole.ADMIN)
@Controller('admin/application-payments')
export class PaymentReportController {
  constructor(private readonly reports: PaymentReportService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'List UG payment attempts and applications without an order',
    description:
      'One row per order. Amounts are in paise. The fee paid flag belongs to the application, not the individual attempt.',
  })
  list(@Query() filters: PaymentReportDto) {
    return this.reports.list(filters);
  }

  @Get('readiness')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary:
      'Check local SBI adapter, registration fee coverage and payment storage without contacting the bank',
  })
  readiness() {
    return this.reports.readiness();
  }
}
