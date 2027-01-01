import { ApplicationPrintService } from './services/application-print.service';
import {
  ApiApplicationSelection,
  SelectedApplicationId,
} from '@/modules/applications/selected-application';
import {
  SubmissionService,
  SubmitApplicationDto,
} from './services/submission.service';
import {
  Body,
  Controller,
  Get,
  Header,
  StreamableFile,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { RegisterApplicantDto } from '@/modules/applications/dto/register-applicant.dto';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { getClientIp } from '@/modules/applications/utils/client-ip.util';
import { ApplicationService } from '@/modules/applications/services/application.service';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { UploadPhotoSignatureResponseDto } from '@/modules/applications/dto/document.dto';
import { EligibilityService } from '@/modules/applications/services/eligibility.service';
import { SubmitApplicantProfileDto } from '@/modules/applicant/dto/submit-profile.dto';
import { InitializeAcademicDto } from '@/modules/academics/dto/initialize-academic.dto';
import { CreateApplicantReservationDto } from '@/modules/reservation/dto/create-reservation.dto';
import { UploadUgApplicantAcademicDto } from '@/modules/academics/dto/upload-academic.dto';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { Public } from '@/modules/auth/decorator/public.decorator';
import { multerOptions } from '@/modules/correction/config/correction-attatchement-multer.config';
// import { Applicant } from '@/modules/applications/entities/applicant.entity';

@ApiTags('Application')
@Controller('application')
export class ApplicationController {
  constructor(
    private readonly applicationPrint: ApplicationPrintService,
    private readonly submissions: SubmissionService,
    private readonly applicationService: ApplicationService,
    private readonly eligibilityService: EligibilityService,
  ) {}

  @Post('register/management')
  @Public()
  @ApiOperation({
    summary:
      'Late management-only registration after CAP registration closes. Existing CAP applicants use their original printout.',
  })
  async registerManagementApplicant(@Body() dto: RegisterApplicantDto) {
    return {
      success: true,
      ...(await this.applicationService.register(dto, true)),
    };
  }

  @Post('/register')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Register a new applicant or add an application using the existing account password',
  })
  @ApiBody({ type: RegisterApplicantDto })
  async registerApplicant(@Body() registerDto: RegisterApplicantDto) {
    const result = await this.applicationService.register(registerDto);
    return { success: true, ...result };
  }

  @Get('document-checklist')
  @Roles(UserRole.APPLICANT)
  @ApiApplicationSelection()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Check upload status and documents needed at the college',
  })
  documentChecklist(
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() applicationId?: string,
  ) {
    return this.applicationPrint.checklist(userId, applicationId);
  }

  @Get('print')
  @Roles(UserRole.APPLICANT)
  @ApiApplicationSelection()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Download the selected completed UG application and checklist',
  })
  @ApiResponse({
    status: 200,
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
  @ApiResponse({
    status: 409,
    description: 'Application is not ready to print',
  })
  async printApplication(
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() applicationId?: string,
  ) {
    const pdf = await this.applicationPrint.print(userId, applicationId);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: 'attachment; filename="ug-application.pdf"',
    });
  }

  @Get('mine')
  @Roles(UserRole.APPLICANT)
  @ApiOperation({
    summary: 'List my UG applications and individual payment statuses',
  })
  listMyApplications(@CurrentUser('id') userId: string) {
    return this.applicationService.listMyApplications(userId);
  }

  @Post('additional')
  @Roles(UserRole.APPLICANT)
  @ApiOperation({
    summary: 'Start another separately paid UG application under this login',
  })
  createAdditionalApplication(@CurrentUser('id') userId: string) {
    return this.applicationService.createAdditionalApplication(userId);
  }

  @ApiApplicationSelection()
  @Get()
  @ApiOperation({
    summary: 'Get personal details',
  })
  @ApiResponse({
    status: 200,
    description: 'Personal details loaded successfully.',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Record not found' })
  @Roles(UserRole.APPLICANT)
  async getMyDetails(
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ) {
    const details = await this.applicationService.getApplicationByUserId(
      userId,
      selectedApplicationId,
    );
    return { success: true, data: details };
  }

  @ApiApplicationSelection()
  @Post('/submit/profile-details')
  @Roles(UserRole.APPLICANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit personal details (final)' })
  @ApiBody({ type: SubmitApplicantProfileDto })
  async submit(
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
    @Body() dto: SubmitApplicantProfileDto,
  ) {
    const application = await this.applicationService.getApplicationByUserId(
      userId,
      selectedApplicationId,
    );

    const data = await this.applicationService.submitApplicantProfile(
      application.id,
      dto,
    );
    return {
      success: true,
      message:
        'Personal details submitted successfully. Your details are now under review.',
    };
  }

  @Roles(UserRole.APPLICANT)
  @ApiApplicationSelection()
  @Post('/submit/reservation')
  @HttpCode(HttpStatus.OK)
  async submitReservation(
    @Body() dto: CreateApplicantReservationDto,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ) {
    const application = await this.applicationService.getApplicationByUserId(
      userId,
      selectedApplicationId,
    );
    const result = await this.applicationService.submitReservation(
      application.id,
      dto,
    );
    return {
      success: true,
      message: 'Applicant reservation saved successfully',
      data: result,
    };
  }

  @Roles(UserRole.APPLICANT)
  @ApiApplicationSelection()
  @Post('initialize/academics')
  @HttpCode(HttpStatus.OK)
  async initializeAcademicSummary(
    // Option A: Extract userId from Auth Guard / Request context
    @Body() dto: InitializeAcademicDto,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ) {
    const application = await this.applicationService.getApplicationByUserId(
      userId,
      selectedApplicationId,
    );
    // Or use @CurrentUser('id') userId: string

    const summary = await this.applicationService.initializeAcademic(
      application.id,
      dto,
    );

    return {
      statusCode: HttpStatus.OK,
      message: 'Academic summary initialized successfully.',
      data: summary,
    };
  }

  @ApiApplicationSelection()
  @Post('/submit/academics')
  @Roles(UserRole.APPLICANT)
  @HttpCode(HttpStatus.OK)
  async uploadUg12thMark(
    @Body() dto: UploadUgApplicantAcademicDto,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ) {
    const application = await this.applicationService.getApplicationByUserId(
      userId,
      selectedApplicationId,
    );

    const academics = await this.applicationService.submitUgAcademic(
      application.id,
      dto,
    );
    return {
      statusCode: HttpStatus.OK,
      message: '12th Grade marks uploaded successfully.',
      data: academics,
    };
  }

  @ApiApplicationSelection()
  @Post('/submit/photo/signature')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.APPLICANT)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'photo', maxCount: 1 },
        { name: 'signature', maxCount: 1 },
      ],
      // multerOptions,
    ),
  )
  async uploadPhotoAndSignature(
    @UploadedFiles()
    files: {
      photo?: Express.Multer.File[];
      signature?: Express.Multer.File[];
    },
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ): Promise<UploadPhotoSignatureResponseDto> {
    const application = await this.applicationService.getApplicationByUserId(
      userId,
      selectedApplicationId,
    );
    return this.applicationService.uploadPhotoAndSignature(
      application.id,
      files,
    );
  }

  // @Get('/eligible/courses')
  // async getEligibleCourses(
  //   @CurrentUser('id') userId: string,
  //   @Query('collegeId') collegeId?: string,
  //   @Query('courseId') courseId?: string,
  // ) {
  //   const application =
  //     await this.applicationService.getApplicationByUserId(userId);
  //   return await this.eligibilityService.getEligibilityCollegeCourses(
  //     application.id,
  //     collegeId,
  //     courseId,
  //   );
  // }

  @ApiApplicationSelection()
  @Get('readiness')
  @Roles(UserRole.APPLICANT)
  readiness(
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ) {
    return this.submissions.readiness(userId, selectedApplicationId);
  }

  @ApiApplicationSelection()
  @Post('submit')
  @Roles(UserRole.APPLICANT)
  @HttpCode(HttpStatus.OK)
  submitApplication(
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
    @Body() dto: SubmitApplicationDto,
  ) {
    return this.submissions.submit(userId, dto, selectedApplicationId);
  }
}
