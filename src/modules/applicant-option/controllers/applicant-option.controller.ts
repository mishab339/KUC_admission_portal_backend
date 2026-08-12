import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApplicantOptionService } from './../services/applicant-option.service';
import { FlatEligibleOptionsResponse } from '../interfaces/eligible-option-response.interfaces';
import { StudentEvaluationContext } from '../../applicant/interfaces/student-evaluation.interface';
import { ApplicantService } from '../../applicant/applicant.service';
import { ApplicationService } from '../../applications/services/application.service';
import { CurrentUser } from '../../auth/decorator/current-user.decorator';

@Controller('applicant-option')
export class ApplicantOptionController {
  constructor(
    private readonly applicantOptionService: ApplicantOptionService,
    private readonly applicantService: ApplicantService,
    private readonly applicationService: ApplicationService,
  ) { }

  @Get('eligible-options')
  async getFlatEligibleOptions(
    @CurrentUser('id') userId: string,
  ) {

    const application =
      await this.applicationService.getApplicationByUserId(userId);
    const context: StudentEvaluationContext =
      await this.applicantService.getApplicantEligibilityAndIndexingData(
        application.id,
      );

    const result = await this.applicantOptionService.getFlatEligibleOptions(context);
    return { statusCode: HttpStatus.OK, message: '...', data: result };

  }
}
