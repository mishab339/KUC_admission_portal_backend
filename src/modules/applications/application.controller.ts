import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFiles,
  UseInterceptors,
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
import { CreateApplicantReservationDto } from './dto/submit-reservation.dto';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { UploadPhotoSignatureResponseDto } from './dto/document.dto';
import { InitializeAcademicSummaryDto } from './dto/initialize-academic.dto';
import { UploadUgApplicantAcademicDto } from './dto/subject-mark.dto';
import { EligibilityService } from './services/eligibility.service';
import { SaveApplicantOptionsDto } from './dto/save-opton.dto';
// import { Applicant } from './entities/applicant.entity';

@ApiTags('Application')
@Controller('application')
export class ApplicationController {
  constructor(
    private readonly authService: StudentAuthService,
    private readonly applicationService: ApplicationService,
    private readonly eligibilityService: EligibilityService,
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
    summary: 'Save draft (partial update)',
  })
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

  @Post()
  @HttpCode(HttpStatus.OK)
  async saveProfile(
    @Body() dto: CreateApplicantReservationDto,
    @CurrentUser('id') userId: string,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    const result = await this.applicationService.saveReservation(
      application.id,
      dto,
    );
    return {
      success: true,
      message: 'Applicant profile saved successfully',
      data: result,
    };
  }

  @Get(':applicationId')
  async getProfile(
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ) {
    const result =
      await this.applicationService.getProfileByApplicationId(applicationId);
    return {
      success: true,
      data: result,
    };
  }

  // @Post('submit/reservation')
  // async submitReservation(
  //   @CurrentUser('id') userId: string,
  //   @Body() dto: SubmitReservationDto,
  // ) {
  //   const data = await this.applicationService.submitReservation(userId, dto);
  //   return {
  //     success: true,
  //     message: 'Reservation details processed and saved successfully.',
  //     data,
  //   };
  // }

  // @Post('submit/misc')
  // async submitMiscAndWeightage(
  //   @CurrentUser('id') userId: string,
  //   @Body() dto: SubmitMiscAndWeightageDto,
  // ) {
  //   const data = await this.applicationService.submitMiscAndWeightage(
  //     userId,
  //     dto,
  //   );
  //   return {
  //     success: true,
  //     message:
  //       'Weightage and miscellaneous parameters successfully calculated and saved.',
  //     data,
  //   };
  // }

  /**
   * Initializes or fetches the applicant's academic summary.
   * Route: POST /api/v1/academic-summaries/initialize
   */
  @Post('initialize/academics')
  @HttpCode(HttpStatus.OK)
  async initializeAcademicSummary(
    // Option A: Extract userId from Auth Guard / Request context
    @Body() dto: InitializeAcademicSummaryDto,
    @CurrentUser('id') userId: string,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    // Or use @CurrentUser('id') userId: string

    const summary = await this.applicationService.initializeAcademicSummary(
      application.id,
      dto.registerNumber,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Academic summary initialized successfully.',
      data: summary,
    };
  }

  @Post('/academics/ug-12th')
  @HttpCode(HttpStatus.OK)
  async uploadUg12thMark(
    @Body() dto: UploadUgApplicantAcademicDto,
    @CurrentUser('id') userId: string,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    const academics = await this.applicationService.uploadUg12thMarks(
      application.id,
      dto,
    );
    return {
      statusCode: HttpStatus.OK,
      message: '12th Grade marks uploaded successfully.',
      data: academics,
    };
  }
  /**
   * Single URI Endpoint:
   * POST /api/v1/applications/:applicationId/documents/photo-signature
   */
  @Post('/documents/photo-signature')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileFieldsInterceptor([
      { name: 'photo', maxCount: 1 },
      { name: 'signature', maxCount: 1 },
    ]),
  )
  async uploadPhotoAndSignature(
    @UploadedFiles()
    files: {
      photo?: Express.Multer.File[];
      signature?: Express.Multer.File[];
    },
    @CurrentUser('id') userId: string,
  ): Promise<UploadPhotoSignatureResponseDto> {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    return this.applicationService.uploadPhotoAndSignature(
      application.id,
      files,
    );
  }

  @Get('eligible-courses')
  async getEligibleCourses(
    @CurrentUser('id') userId: string,
    @Query('collegeId') collegeId?: string,
    @Query('courseId') courseId?: string,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    return await this.eligibilityService.getEligibilityCollegeCourses(
      application.id,
      collegeId,
      courseId,
    );
  }

  @Post('applicant-options')
  @HttpCode(HttpStatus.OK)
  async saveOptions(
    @Body() dto: SaveApplicantOptionsDto,
    @CurrentUser('id') userId: string,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    const savedOptions = await this.applicationService.saveApplicantOptions(
      application.id,
      dto,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Course preferences saved successfully.',
      totalSelected: savedOptions.length,
      data: savedOptions,
    };
  }

  @Get('applicant-options/:applicationId')
  async getOptions(
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
  ) {
    const options =
      await this.applicationService.getApplicantOptions(applicationId);
    return {
      statusCode: HttpStatus.OK,
      data: options,
    };
  }
}
