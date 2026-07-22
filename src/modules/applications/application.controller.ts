import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { application, Request } from 'express';
import { StudentAuthService } from './services/student-auth.service';
import { RegisterDto } from '../auth/dto/register.dto';
import { RegisterApplicantDto } from './dto/register-applicant.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { LoginApplicantDto } from '../auth/dto/login-applicant.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { OtpType } from './enum/otp-type.enum';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { Public } from '../auth/decorator/public.decorator';
import { getClientIp } from './utils/client-ip.util';
import { ApplicationService } from './services/application.service';
import { Application } from './entities/application.entity';
import { SubmitPersonalDetailsDto } from './dto/Personal-detail.dto';
import { SaveDraftDto } from './dto/applicate-save-draft.dto';
import { SubmitMiscAndWeightageDto } from './dto/submit-misc-and-weightage.dto';
import { SubmitReservationDto } from './dto/submit-reservation.dto';
// import { Applicant } from './entities/applicant.entity';

@ApiTags('Application')
@Controller('application')
export class ApplicationController {
  constructor(
    private readonly authService: StudentAuthService,
    private readonly applicationService: ApplicationService,
  ) {}

  // @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new student applicant',
  })
  @ApiBody({ type: RegisterApplicantDto })
  @ApiResponse({
    status: 201,
    description: 'Registration successful. Mobile OTP sent.',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation error or passwords do not match',
  })
  @ApiResponse({
    status: 409,
    description: 'Email, mobile, or Aadhaar already registered',
  })
  async registerApplicant(
    @Body() registerDto: RegisterApplicantDto,
    @Req() req: Request,
  ) {
    console.log(registerDto);
    const result = await this.applicationService.register(
      registerDto,
      getClientIp(req),
    );
    return { success: true, ...result };
  }

  @Get('personal-details')
  @ApiOperation({
    summary: 'Get personal details',
  })
  @ApiResponse({
    status: 200,
    description: 'Personal details loaded successfully.',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Record not found' })
  async getMyDetails(@CurrentUser('id') userId: string) {
    const details =
      await this.applicationService.getApplicationByUserId(userId);
    return { success: true, data: details };
  }

  @Patch('save-draft')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Save draft (partial update)'  })
  @ApiBody({ type: SaveDraftDto })
  @ApiResponse({
    status: 200,
    description: 'Draft saved successfully.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid field values or FK not found',
  })
  @ApiResponse({
    status: 403,
    description: 'Record already submitted or locked',
  })
  async saveDraft(@CurrentUser() userId: string, @Body() dto: SaveDraftDto) {
    const data = await this.applicationService.saveDraft(userId, dto);
    return {
      success: true,
      message: 'Draft saved successfully.',
      data: {
        submissionStatus: data.submissionStatus,
        lastSavedAt: data.lastSavedAt,
      },
    };
  }

  @Post('submit/personal-detail ')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Submit personal details (final)',
  })
  @ApiBody({ type: SubmitPersonalDetailsDto })
  @ApiResponse({
    status: 200,
    description: 'Personal details submitted successfully.',
  })
  @ApiResponse({ status: 400, description: 'Validation failed or FK invalid' })
  @ApiResponse({ status: 403, description: 'Already submitted or locked' })
  @ApiResponse({
    status: 422,
    description: 'Post office does not belong to selected district',
  })
  async submit(
    @CurrentUser() userId: string,
    @Body() dto: SubmitPersonalDetailsDto,
  ) {
    const data = await this.applicationService.submitPersonalDetails(
      userId,
      dto,
    );
    return {
      success: true,
      message:
        'Personal details submitted successfully. Your details are now under review.',
      data: {
        submissionStatus: data.submissionStatus,
        submittedAt: data.submittedAt,
      },
    };
  }

  @Post('submit/reservation')
  async submitReservation(
    @CurrentUser('id') userId: string,
    @Body() dto: SubmitReservationDto,
  ) {
    const data = await this.applicationService.submitReservation(userId, dto);
    return {
      success: true,
      message: 'Reservation details processed and saved successfully.',
      data,
    };
  }

  @Post('submit/misc')
  async submitMiscAndWeightage(
    @CurrentUser('id') userId: string,
    @Body() dto: SubmitMiscAndWeightageDto,
  ) {
    const data = await this.applicationService.submitMiscAndWeightage(
      userId,
      dto,
    );
    return {
      success: true,
      message:
        'Weightage and miscellaneous parameters successfully calculated and saved.',
      data,
    };
  }
}
