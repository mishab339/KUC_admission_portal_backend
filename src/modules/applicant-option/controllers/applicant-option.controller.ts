import { ApiApplicationSelection, SelectedApplicationId } from '@/modules/applications/selected-application';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApplicantOptionService } from '@/modules/applicant-option/services/applicant-option.service';
import { FlatEligibleOptionsResponse } from '@/modules/applicant-option/interfaces/eligible-option-response.interfaces';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import { ApplicantService } from '@/modules/applicant/applicant.service';
import { ApplicationService } from '@/modules/applications/services/application.service';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { OptionIndexMarkResult } from '@/modules/rules/interfaces/option-index-mark.interface';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { UploadApplicantOptionsDto } from '@/modules/applicant-option/dto/save-opton.dto';

@ApiTags('Applicant Option')
@Roles(UserRole.APPLICANT)
@Controller('applicant-option')
export class ApplicantOptionController {
  constructor(
    private readonly applicantOptionService: ApplicantOptionService,
    private readonly applicantService: ApplicantService,
    private readonly applicationService: ApplicationService,
    private readonly indexService: IndexCalculationService,
  ) {}

  @Get('option-limit')
  getApplicantOptionLimit() {
    return this.applicantOptionService.getApplicantOptionLimit();
  }

  @ApiApplicationSelection()
  @Get('eligible-options')
  async getFlatEligibleOptions(@CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined) {
    const application =
      await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    const context: StudentEvaluationContext =
      await this.applicantService.getApplicantEligibilityAndIndexingData(
        application.id,
      );

    const result =
      await this.applicantOptionService.getFlatEligibleOptions(context);
    return { statusCode: HttpStatus.OK, message: '...', data: result };
  }

  @ApiApplicationSelection()
  @Get('index/course/:courseId/college/:collegeId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Calculate index mark for a course-college pair',
    description:
      'Evaluates base marks, global bonus/weightage rules (including college-district match), and deductions.',
  })
  @ApiParam({ name: 'courseId', description: 'UUID of the Course' })
  @ApiParam({ name: 'collegeId', description: 'UUID of the College' })
  @ApiOkResponse({ description: 'Calculated index mark result' })
  @ApiNotFoundResponse({ description: 'Course or College not found' })
  async calculateSingleOptionIndex(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('collegeId', ParseUUIDPipe) collegeId: string,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ): Promise<OptionIndexMarkResult> {
    const application =
      await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    const context =
      await this.applicantService.getApplicantEligibilityAndIndexingData(
        application.id,
      );

    await this.applicantOptionService.requireActiveOffering(
      courseId,
      collegeId,
    );
    return this.indexService.calculateOptionIndexMark(
      courseId,
      collegeId,
      context,
    );
  }

  // @Post()
  // @HttpCode(HttpStatus.OK)
  // @ApiOperation({
  //   summary: 'Submit or update applicant course options',
  //   description:
  //     'Replaces previous options, evaluates course eligibility, computes index marks and breakdown via JSONLogic engine, and stores up to 20 ranked choices.',
  // })
  // @ApiOkResponse({
  //   description:
  //     'Options saved successfully with calculated index mark breakdown.',
  //   type: [ApplicantOption],
  // })
  // @ApiBadRequestResponse({
  //   description:
  //     'Validation error (e.g., >20 options, duplicate priority ranks, or missing required fields).',
  // })
  // @ApiNotFoundResponse({
  //   description: 'Application or academic profile not found for the given ID.',
  // })
  // async saveOptions(
  //   @CurrentUser('id') userId: string,
  //   @Body() dto: UploadApplicantOptionsDto,
  // ): Promise<ApplicantOption[]> {
  //   const application =
  //     await this.applicationService.getApplicationByUserId(userId);
  //   return await this.applicantOptionService.saveApplicantOptions(
  //     application,
  //     dto,
  //   );
  // }

  @ApiApplicationSelection()
  @Get()
  @ApiOperation({
    summary: 'Retrieve submitted options for an application',
    description:
      'Fetches all saved options ordered sequentially by priority rank (starting at 1).',
  })
  @ApiOkResponse({
    description: 'List of applicant options sorted by priority number.',
    type: [ApplicantOption],
  })
  @ApiNotFoundResponse({
    description: 'Application not found.',
  })
  async getOptions(
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ): Promise<ApplicantOption[]> {
    const application =
      await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    return await this.applicantOptionService.getApplicantOptions(
      application.id,
    );
  }

  /**
   * POST body = { options: [{ collegeCourseId, priority }, ...] }
   * Upserts the student's active option list; triggers async (or inline,
   * per config) index computation for any newly-added college courses.
   */
  @Roles(UserRole.APPLICANT)
  @ApiApplicationSelection()
  @Post('/submit-option')
  async submitOptions(
    // @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
    @Body() dto: UploadApplicantOptionsDto,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    return this.applicantOptionService.submitOptions(application, userId, dto);
  }

  /** Returns active options with their computed index status/marks attached */
  @ApiApplicationSelection()
  @Get('/get-option')
  async list(
    // @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    return this.applicantOptionService.getOptionsWithStatus(
      application,
      userId,
    );
  }
}
