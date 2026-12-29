import { ApiApplicationSelection, SelectedApplicationId } from '@/modules/applications/selected-application';
import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { ApplicationService } from '@/modules/applications/services/application.service';
import { ApplicantOptionService } from '../services/applicant-option.service';
import { UploadApplicantOptionsDto } from '../dto/save-opton.dto';

@Controller('application')
@Roles(UserRole.APPLICANT)
export class ApplicationOptionsController {
  constructor(
    private applicationService: ApplicationService,
    private options: ApplicantOptionService,
  ) {}

  @ApiApplicationSelection()
  @Post('applicant/options')
  @HttpCode(HttpStatus.OK)
  async saveOptions(
    @Body() dto: UploadApplicantOptionsDto,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    const savedOptions = await this.options.submitOptions(
      application,
      userId,
      dto,
    );
    return {
      statusCode: HttpStatus.OK,
      message: 'Course preferences saved successfully.',
      totalSelected: savedOptions.length,
      data: savedOptions,
    };
  }
}
