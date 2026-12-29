import { ApiOperation, ApiQuery } from '@nestjs/swagger';
import { OptionRequestStatus } from '../enums/option-correction-request.enum';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { ApiApplicationSelection } from '@/modules/applications/selected-application';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Controller,
  Post,
  Put,
  Get,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { OptionCorrectionWindowGuard } from '@/modules/correction/guards/option-correction-window.guard';
import { OptionCorrectionRequestService } from '@/modules/correction/services/option-correction-request.service';
import {
  AdminReviewDto,
  CreateOptionEditRequestDto,
} from '@/modules/correction/dto/request-option-edit.dto';
import { UploadApplicantOptionsDto } from '@/modules/applicant-option/dto/save-opton.dto';
import { SkipGuard } from '@/common/decorators/skip-guard.decorator';

@Roles(UserRole.APPLICANT)
@Controller('correction/option-edit-requests')
@UseGuards(OptionCorrectionWindowGuard) // Both Auth & Window constraints
export class OptionCorrectionRequestController {
  constructor(private readonly optionCorrectionService: OptionCorrectionRequestService) {}

  @ApiApplicationSelection()
  @Post()
  @HttpCode(HttpStatus.OK)
  async create(@Req() req: any, @Body() dto: CreateOptionEditRequestDto) {
    const applicationId = req.application.id;
    return await this.optionCorrectionService.requestOptionEdit(
      applicationId,
      dto,
    );
  }

  @ApiApplicationSelection()
  @Get()
  async findByApplication(@Req() req: any) {
    const applicationId = req.application.id;
    return await this.optionCorrectionService.getRequestStatus(applicationId);
  }

  @ApiApplicationSelection()
  @Put('update-options')
  @HttpCode(HttpStatus.OK)
  async updateOptions(@Req() req: any, @Body() dto: UploadApplicantOptionsDto) {
    const application = req.application;
    const userId = req.user.id;
    await this.optionCorrectionService.updateLiveOptions(application, userId, dto);
    return { message: 'Options updated successfully.' };
  }

  @ApiApplicationSelection()
  @Post('submit-lock')
  @HttpCode(HttpStatus.OK)
  async submitAndLock(@Req() req: any) {
    const applicationId = req.application.id;
    const result =
      await this.optionCorrectionService.lockAndSubmitOptions(applicationId);
    return {
      message: 'Your option changes have been successfully saved and locked.',
      ticketNumber: result.ticketNumber,
    };
  }

  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.STUDENT_VERIFICATION, PermissionAction.VIEW)
  @SkipGuard()
  @Get('requests/ug')
  @ApiOperation({ summary: 'Search UG option change requests for section review' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, enum: OptionRequestStatus })
  @ApiQuery({ name: 'search', required: false, type: String })
  listUgRequests(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('status') status?: OptionRequestStatus,
    @Query('search') search?: string,
  ) {
    return this.optionCorrectionService.listUgRequests(page, status, search);
  }

  @Roles(UserRole.ADMIN, UserRole.SECTION)
  @Permissions(PermissionModule.STUDENT_VERIFICATION, PermissionAction.VIEW)
  @SkipGuard()
  @Get('requests')
  listRequests() {
    return this.optionCorrectionService.listPendingReviews();
  }

  @Roles(UserRole.SECTION)
  @Permissions(PermissionModule.STUDENT_VERIFICATION, PermissionAction.UPDATE)
  @SkipGuard()
  @ApiOperation({ summary: 'Allow the applicant to edit options or reject the request' })
  @Put('requests/:ticketId/review')
  async reviewOptionRequest(
    @Param('ticketId', ParseUUIDPipe) ticketId: string,
    @Body() dto: AdminReviewDto,
    @Req() req: any,
  ) {
    const reviewerUserId = req.user.id;
    const updatedTicket = await this.optionCorrectionService.reviewOptionRequest(
      ticketId,
      reviewerUserId,
      dto,
    );

    return {
      message: dto.approve
        ? 'Request approved. Student can now edit options.'
        : 'Request rejected.',
      ticket: updatedTicket,
    };
  }
}
