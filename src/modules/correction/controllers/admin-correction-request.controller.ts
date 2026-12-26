import { ApiOperation } from '@nestjs/swagger';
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
import { CorrectionRequestService } from '@/modules/correction/services/correction-request.service';
import { CorrectionRequestStatus } from '@/modules/correction/enums/correction-request.enum';
import { FilesInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { multerOptions } from '@/modules/correction/config/correction-attatchement-multer.config';
import {
  AdminChangeStatusDto,
  AdminReplyCorrectionRequestDto,
} from '@/modules/correction/dto/correction-request.dto';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import { Roles } from '@/common/decorators/roles.decorator';

function toFileInfo(files: Express.Multer.File[] = []) {
  return files.map((f) => ({
    originalFileName: f.originalname,
    storedFileName: f.filename,
    filePath: f.path,
    mimeType: f.mimetype,
    fileSizeBytes: f.size,
  }));
}

@Roles(UserRole.ADMIN)
@Controller('admin/correction-request')
export class AdminCorrectionRequestController {
  constructor(
    private readonly correctionRequestService: CorrectionRequestService,
  ) {}

  @Get()
  list(
    @Query('status') status: CorrectionRequestStatus | undefined,
    // @Query('assignedAdminId') assignedAdminId: string | undefined,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 25,
  ) {
    return this.correctionRequestService.listForAdmin(
      { status },
      page,
      limit,
    );
  }

  @Get(':requestId')
  getThread(@Param('requestId', new ParseUUIDPipe()) requestId: string) {
    return this.correctionRequestService.getThreadForAdmin(requestId);
  }


  @Post(':requestId/messages')
  @UseInterceptors(FilesInterceptor('files', 5))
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
      files,
    );
  }

  @ApiOperation({summary:'Review a correction or apply corrected values and mark it fixed',description:'For fixed status, provide corrected marks, profile fields or a document attachment from the same request. Changes are recorded in the request history.'})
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
