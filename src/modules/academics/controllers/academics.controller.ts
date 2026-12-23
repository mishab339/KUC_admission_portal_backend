import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AcademicService } from '@/modules/academics/services/academic.service';
import { UploadUgApplicantAcademicDto } from '@/modules/academics/dto/upload-academic.dto';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { ApplicationService } from '@/modules/applications/services/application.service';

@ApiTags('Academics')
@ApiBearerAuth()
@Controller('academics')
export class AcademicController {
  constructor(
    private readonly academicService: AcademicService,
    private readonly applicationService: ApplicationService,
  ) {}

  /**
   * POST /academics/ug
   * Submit +2 academic details for a UG application.
   * The currently authenticated applicant's application is resolved from the JWT.
   */
  @Roles(UserRole.APPLICANT)
  @Post('ug')
  @ApiOperation({ summary: 'Submit UG (+2) academic details' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Academic details submitted successfully',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Validation failed',
  })
  @ApiResponse({
    status: HttpStatus.CONFLICT,
    description: 'Academic details already submitted',
  })
  async submitUgAcademic(
    @CurrentUser('id') userId: string,
    @Body() dto: UploadUgApplicantAcademicDto,
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    const result = await this.applicationService.submitUgAcademic(
      application.id,
      dto,
    );
    return {
      statusCode: HttpStatus.CREATED,
      message: 'Academic details submitted successfully.',
      data: result,
    };
  }

  /**
   * GET /academics/ug
   * Retrieve the current applicant's submitted academic details.
   */
  @Get('ug')
  @ApiOperation({ summary: 'Get submitted academic details' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Academic details retrieved',
  })
  async getUgAcademic(@CurrentUser('id') userId: string) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    const result = await this.academicService.findByAppId(application.id);
    return {
      statusCode: HttpStatus.OK,
      message: 'Academic details retrieved successfully.',
      data: result,
    };
  }
}
