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
} from '@nestjs/common';
import { OptionCorrectionWindowGuard } from '@/modules/correction/guards/option-correction-window.guard';
import { OptionChangesService } from '@/modules/correction/services/option-correction-request.service';
import {
  AdminReviewDto,
  CreateOptionEditRequestDto,
} from '@/modules/correction/dto/request-option-edit.dto';
import { UploadApplicantOptionsDto } from '@/modules/applicant-option/dto/save-opton.dto';
import { SkipGuard } from '@/common/decorators/skip-guard.decorator';

@Controller('correction/option-edit-requests')
@UseGuards(OptionCorrectionWindowGuard) // Both Auth & Window constraints
export class OptionEditRequestController {
  constructor(private readonly optionChangesService: OptionChangesService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async create(@Req() req: any, @Body() dto: CreateOptionEditRequestDto) {
    const applicationId = req.application.id;
    return await this.optionChangesService.requestOptionEdit(
      applicationId,
      dto,
    );
  }

  @Get()
  async findByApplication(@Req() req: any) {
    const applicationId = req.application.id;
    return await this.optionChangesService.getRequestStatus(applicationId);
  }

  @Put('update-options')
  @HttpCode(HttpStatus.OK)
  async updateOptions(@Req() req: any, @Body() dto: UploadApplicantOptionsDto) {
    const application = req.application;
    const userId = req.user.id;
    await this.optionChangesService.updateLiveOptions(application, userId, dto);
    return { message: 'Options updated successfully.' };
  }

  @Post('submit-lock')
  @HttpCode(HttpStatus.OK)
  async submitAndLock(@Req() req: any) {
    const applicationId = req.application.id;
    const result =
      await this.optionChangesService.lockAndSubmitOptions(applicationId);
    return {
      message: 'Your option changes have been successfully saved and locked.',
      ticketNumber: result.ticketNumber,
    };
  }

  @SkipGuard()
  @Put('requests/:ticketId/review')
  async reviewOptionRequest(
    @Param('ticketId') ticketId: string,
    @Body() dto: AdminReviewDto,
    @Req() req: any,
  ) {
    const adminId = req.user.id;
    const updatedTicket = await this.optionChangesService.reviewOptionRequest(
      ticketId,
      adminId,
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
