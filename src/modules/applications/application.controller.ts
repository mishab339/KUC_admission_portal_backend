import {
  Body,
  Controller,
  Get,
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
import { RegisterApplicantDto } from './dto/register-applicant.dto';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { getClientIp } from './utils/client-ip.util';
import { ApplicationService } from './services/application.service';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { UploadPhotoSignatureResponseDto } from './dto/document.dto';
import { EligibilityService } from './services/eligibility.service';
import { SubmitApplicantProfileDto } from '../applicant/dto/submit-profile.dto';
import { InitializeAcademicDto } from '../academics/dto/initialize-academic.dto';
import { CreateApplicantReservationDto } from '../reservation/dto/create-reservation.dto';
import { UploadUgApplicantAcademicDto } from '../academics/dto/upload-academic.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Roles } from '../auth/decorator/role.decorator';
import { UserRole } from '../users/enums/user-role.enum';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Public } from '../auth/decorator/public.decorator';
import { UploadApplicantOptionsDto } from '../applicant-option/dto/save-opton.dto';
import { multerOptions } from '../correction/config/correction-attatchement-multer.config';
// import { Applicant } from './entities/applicant.entity';

@ApiTags('Application')
@Controller('application')
export class ApplicationController {
  constructor(
    private readonly applicationService: ApplicationService,
    private readonly eligibilityService: EligibilityService,
  ) {}

  @Post('/register')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new student applicant',
  })
  @ApiBody({ type: RegisterApplicantDto })
  async registerApplicant(@Body() registerDto: RegisterApplicantDto) {
    console.log(registerDto);
    const result = await this.applicationService.register(registerDto);
    return { success: true, ...result };
  }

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
  async getMyDetails(@CurrentUser('id') userId: string) {
    const details =
      await this.applicationService.getApplicationByUserId(userId);
    return { success: true, data: details };
  }

  @Post('/submit/profile-details')
  @Roles(UserRole.APPLICANT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Submit personal details (final)' })
  @ApiBody({ type: SubmitApplicantProfileDto })
  async submit(
    @CurrentUser('id') userId: string,
    @Body() dto: SubmitApplicantProfileDto,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);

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

  @Post('/submit/reservation')
  @HttpCode(HttpStatus.OK)
  async submitReservation(
    @Body() dto: CreateApplicantReservationDto,
    @CurrentUser('id') userId: string,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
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

  @Post('initialize/academics')
  @HttpCode(HttpStatus.OK)
  async initializeAcademicSummary(
    // Option A: Extract userId from Auth Guard / Request context
    @Body() dto: InitializeAcademicDto,
    @CurrentUser('id') userId: string,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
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

  @Post('/submit/academics')
  @Roles(UserRole.APPLICANT)
  @HttpCode(HttpStatus.OK)
  async uploadUg12thMark(
    @Body() dto: UploadUgApplicantAcademicDto,
    @CurrentUser('id') userId: string,
  ) {
    console.log(userId);
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    console.log(application);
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
  ): Promise<UploadPhotoSignatureResponseDto> {

    console.log(files)
    const application =
      await this.applicationService.getApplicationByUserId(userId);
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

  @Post('applicant/options')
  @HttpCode(HttpStatus.OK)
  async saveOptions(
    @Body() dto: UploadApplicantOptionsDto,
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

  // @Get('applicant-options/:applicationId')
  // async getOptions(
  //   @Param('applicationId', ParseUUIDPipe) applicationId: string,
  // ) {
  //   const options =
  //     await this.applicationService.getApplicantOptions(applicationId);
  //   return {
  //     statusCode: HttpStatus.OK,
  //     data: options,
  //   };
  // }
}
