import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UseGuards } from '@nestjs/common';
import { ApplicationOwnerGuard } from '@/modules/auth/guards/application-owner.guard';
import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { StudentAcademicProfileDto } from '@/modules/applicant/dto/academic-upload.dto';
import { ApplicantService } from '@/modules/applicant/applicant.service';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';

@Controller('applicant')
export class ApplicantController {
  constructor(private readonly applicantService: ApplicantService) {}


  @Get(':applicationId/eligibilityIndexing')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Get eligibility and indexing data for an application',
    description:
      'Aggregates academic marks, reservation status, and personal details needed for index mark processing.',
  })
  @ApiParam({
    name: 'applicationId',
    description: 'The unique application identifier',
    example: 'APP-2026-89412',
  })
  @ApiResponse({
    status: 200,
    description: 'Data successfully retrieved for eligibility evaluation.',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid or missing Application ID.',
  })
  @ApiResponse({
    status: 404,
    description: 'Academic, reservation, or profile record not found.',
  })
  @Roles(UserRole.ADMIN, UserRole.SECTION, UserRole.APPLICANT)
  @Permissions(PermissionModule.APPLICATIONS, PermissionAction.VIEW)
  @UseGuards(ApplicationOwnerGuard)
  async getApplicantEligibilityAndIndexingData(
    @Param('applicationId') applicationId: string,
  ): Promise<StudentEvaluationContext> {
    if (!applicationId) {
      throw new BadRequestException('Application ID param is required');
    }

    return this.applicantService.getApplicantEligibilityAndIndexingData(
      applicationId,
    );
  }
}
