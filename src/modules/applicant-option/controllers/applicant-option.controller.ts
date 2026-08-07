import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApplicantOptionService } from './../services/applicant-option.service';
import { FlatEligibleOptionsResponse } from '../interfaces/eligible-option-response.interfaces';
import { StudentEvaluationContext } from '../../applicant/interfaces/student-evaluation.interface';

@Controller('applicant-option')
export class ApplicantOptionController {
  constructor(private readonly applicantOptionService: ApplicantOptionService) {}

  @Post('eligible-options')
  @HttpCode(HttpStatus.OK)
  async getFlatEligibleOptions(
    @Body() context: StudentEvaluationContext,
  ): Promise<FlatEligibleOptionsResponse> {
    return await this.applicantOptionService.getFlatEligibleOptions(context);
  }
}
