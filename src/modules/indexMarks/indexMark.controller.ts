import { ApiApplicationSelection, SelectedApplicationId } from '@/modules/applications/selected-application';
import { Roles as RequireRoles } from '@/modules/auth/decorator/role.decorator';
import { UserRole as Role } from '@/modules/users/enums/user-role.enum';
import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import { IndexMarkService } from './indexMark.service';
import { ApplicationService } from '../applications/services/application.service';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import { ApplicantService } from '@/modules/applicant/applicant.service';

@RequireRoles(Role.ADMIN)
@Controller('index-mark')
export class IndexMarkController {
  constructor(
    private readonly indexMarkService: IndexMarkService,
    private readonly indexMarkFinalService: IndexCalculationService,
    private readonly applicationService: ApplicationService,
    private readonly applicantProfileService: ApplicantService,
  ) {}
  @ApiApplicationSelection()
  @Post('/:collegeId/:courseId')
  @HttpCode(HttpStatus.OK)
  async saveIndexMark(
    @Param('collegeId') collegeId: string,
    @Param('courseId') courseId: string,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    const context =
      await this.applicantProfileService.getApplicantEligibilityAndIndexingData(
        application.id,
      );
    const indexMarks =
      await this.indexMarkFinalService.calculateOptionIndexMark(
        collegeId,
        courseId,
        context,
      );

    return {
      statusCode: HttpStatus.OK,
      message: 'Course preferences and index marks updated successfully.',
      data: {
        indexMarks,
      },
    };
  }
}
