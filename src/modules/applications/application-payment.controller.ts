import {
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { ApplicationPaymentService } from './services/application-payment.service';

@ApiTags('UG registration payments')
@ApiBearerAuth('JWT-auth')
@Roles(UserRole.APPLICANT)
@Controller('application/:applicationId/payment')
export class ApplicationPaymentController {
  constructor(private readonly payments: ApplicationPaymentService) {}

  @Get()
  @ApiOperation({
    summary: 'Check your registration payment and latest transaction',
    description:
      'Amounts are in paise. Null means no confirmed fee or historical amount is available.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment status and gateway availability',
  })
  status(
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.payments.status(applicationId, userId);
  }

  @Post('start')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Start or resume university SBI checkout for an unpaid UG draft',
  })
  @ApiResponse({
    status: 200,
    description: 'Order ID, amount in paise, currency and checkout URL',
  })
  @ApiResponse({
    status: 503,
    description: 'University gateway or fee policy unavailable',
  })
  start(
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.payments.start(applicationId, userId);
  }

  @Post(':orderId/verify')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Check payment directly with the university gateway',
    description: 'No payment result or amount is accepted from the browser.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment details with PENDING, PAID, FAILED or REVIEW status',
  })
  @ApiResponse({ status: 503, description: 'University gateway unavailable' })
  verify(
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.payments.verify(applicationId, orderId, userId);
  }
}
