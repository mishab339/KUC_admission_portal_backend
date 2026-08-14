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
import { ApplicantOptionService } from './../services/applicant-option.service';
import { FlatEligibleOptionsResponse } from '../interfaces/eligible-option-response.interfaces';
import { StudentEvaluationContext } from '../../applicant/interfaces/student-evaluation.interface';
import { ApplicantService } from '../../applicant/applicant.service';
import { ApplicationService } from '../../applications/services/application.service';
import { CurrentUser } from '../../auth/decorator/current-user.decorator';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { OptionIndexMarkResult } from '../../rules/interfaces/option-index-mark.interface';
import { IndexCalculationService } from '../../rules/services/index-calculation.service';

@Controller('applicant-option')
export class ApplicantOptionController {
  constructor(
    private readonly applicantOptionService: ApplicantOptionService,
    private readonly applicantService: ApplicantService,
    private readonly applicationService: ApplicationService,
    private readonly indexService: IndexCalculationService,
  ) {}

  @Get('eligible-options')
  async getFlatEligibleOptions(@CurrentUser('id') userId: string) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    const context: StudentEvaluationContext =
      await this.applicantService.getApplicantEligibilityAndIndexingData(
        application.id,
      );

    const result =
      await this.applicantOptionService.getFlatEligibleOptions(context);
    return { statusCode: HttpStatus.OK, message: '...', data: result };
  }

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
  ): Promise<OptionIndexMarkResult> {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    const context =
      await this.applicantService.getApplicantEligibilityAndIndexingData(
        application.id,
      );
      
    return this.indexService.calculateOptionIndexMark(
      courseId,
      collegeId,
      context,
    );
  }
}
