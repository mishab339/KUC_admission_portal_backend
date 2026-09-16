import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { CorrectionRequestService } from '../correction-request.service';
import { CorrectionRequestStatus } from '../enums/correction-request.enum';
import { FilesInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../../auth/decorator/current-user.decorator';
import { correctionAttachmentMulterOptions } from '../config/correction-attatchement-multer.config';
import {
  AdminChangeStatusDto,
  AdminReplyCorrectionRequestDto,
} from '../dto/correction-request.dto';

function toFileInfo(files: Express.Multer.File[] = []) {
  return files.map((f) => ({
    originalFileName: f.originalname,
    storedFileName: f.filename,
    filePath: f.path,
    mimeType: f.mimetype,
    fileSizeBytes: f.size,
  }));
}

@Controller('admin/correction-request')
export class AdminCorrectionRequestController {
  constructor(
    private readonly correctionRequestService: CorrectionRequestService,
  ) {}

  @Get()
  list(
    @Query('status') status: CorrectionRequestStatus | undefined,
    @Query('assignedAdminId') assignedAdminId: string | undefined,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('pageSize', new ParseIntPipe({ optional: true })) pageSize = 25,
  ) {
    return this.correctionRequestService.listForAdmin(
      { status, assignedAdminId },
      page,
      pageSize,
    );
  }

  @Get(':requestId')
  getThread(@Param('requestId', new ParseUUIDPipe()) requestId: string) {
    return this.correctionRequestService.getThreadForAdmin(requestId);
  }

  /**
   * multipart/form-data: body, files[], status (optional)
   * Passing `status` resolves the ticket and posts the reply atomically —
   * this is the common case ("Fixed — corrected DOB, see attached proof").
   * Omit `status` to just reply without changing state (e.g. asking a
   * clarifying question).
   */

  @Post(':requestId/messages')
  @UseInterceptors(
    FilesInterceptor('files', 5, correctionAttachmentMulterOptions),
  )
  reply(
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: AdminReplyCorrectionRequestDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.correctionRequestService.addAdminMessage(
      requestId,
      adminUserId,
      dto,
      toFileInfo(files),
    );
  }

  @Patch(':requestId/status')
  changeStatus(
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() body: AdminChangeStatusDto,
  ) {
    return this.correctionRequestService.changeStatus(
      requestId,
      adminUserId,
      body,
    );
  }
}
