// src/modules/option-changes/option-changes.controller.ts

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
import { OptionCorrectionWindowGuard } from '../guards/option-window.guard';
import { OptionChangesService } from '../services/option-change.service';
import {
  AdminReviewDto,
  RequestOptionEditDto,
} from '../dto/request-option-edit.dto';
import { UploadApplicantOptionsDto } from '../../applicant-option/dto/save-opton.dto';
// import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
// import { OptionCorrectionWindowGuard } from './guards/option-correction-window.guard';
// import { OptionChangesService } from './option-changes.service';
// import { RequestOptionEditDto, UpdateLiveOptionsDto } from './dto/option-change.dto';

@Controller('application/options-correction')
@UseGuards(OptionCorrectionWindowGuard) // Both Auth & Window constraints
export class OptionChangesController {
  constructor(private readonly optionChangesService: OptionChangesService) {}

  /**
   * Get active option request ticket status for UI state
   */
  @Get('status')
  async getStatus(@Req() req: any) {
    const applicationId = req.application.id;
    return await this.optionChangesService.getRequestStatus(applicationId);
  }

  /**
   * 1. Request Edit Permission (Requires Correction Fee Transaction)
   */
  @Post('request-edit')
  @HttpCode(HttpStatus.OK)
  async requestEdit(@Req() req: any, @Body() dto: RequestOptionEditDto) {
    const applicationId = req.application.id;
    return await this.optionChangesService.requestOptionEdit(
      applicationId,
      dto,
    );
  }

  /**
   * 2. Save Updated Options to Existing Table (Draft mode while UNLOCKED)
   */
  @Put('update-options')
  @HttpCode(HttpStatus.OK)
  async updateOptions(@Req() req: any, @Body() dto: UploadApplicantOptionsDto) {
    const application = req.application;
    const userId = req.user.id;
    await this.optionChangesService.updateLiveOptions(application, userId, dto);
    return { message: 'Options updated successfully.' };
  }

  /**
   * 3. Submit and Lock Options
   */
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

  /**
   * Admin approves or rejects a student's edit request ticket
   */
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
