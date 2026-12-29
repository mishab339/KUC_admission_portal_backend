import {
  Controller,
  Get,
  Post,
  Header,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { AdmissionPaymentService } from './services/admission-payment.service';

@ApiTags('University admission fee')
@ApiBearerAuth('JWT-auth')
@Roles(UserRole.APPLICANT)
@Controller('admission/payments')
export class AdmissionPaymentController {
  constructor(private readonly payments: AdmissionPaymentService) {}
  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Check the admission fee shared by your applications',
  })
  status(@CurrentUser('id') userId: string) {
    return this.payments.status(userId);
  }
  @Post('start')
  @ApiOperation({ summary: 'Start or resume your single admission fee order' })
  start(@CurrentUser('id') userId: string) {
    return this.payments.start(userId);
  }
  @Post(':orderId/verify')
  @ApiOperation({
    summary: 'Verify your admission fee directly with the university gateway',
  })
  verify(
    @CurrentUser('id') userId: string,
    @Param('orderId', ParseUUIDPipe) orderId: string,
  ) {
    return this.payments.verify(userId, orderId);
  }
}
