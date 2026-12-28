import { Body, Controller, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '@/modules/auth/decorator/public.decorator';
import { RegisterApplicantDto } from './dto/register-applicant.dto';
import { ApplicationService } from './services/application.service';

@ApiTags('Auth')
@Controller('auth')
export class ApplicantRegistrationController {
  constructor(private readonly applications: ApplicationService) {}

  @Post('register')
  @Public()
  @ApiOperation({ summary: 'Create a UG application using a new account or an existing applicant password' })
  async register(@Body() registration: RegisterApplicantDto) {
    const data = await this.applications.register(registration);
    return { statusCode: HttpStatus.CREATED, message: data.message, data };
  }
}
