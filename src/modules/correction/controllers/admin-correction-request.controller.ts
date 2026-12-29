import { SectionStaffServices } from '@/modules/section-staffs/section-staffs.service';
import { ConfigService } from '@nestjs/config';
import { resolve, sep } from 'node:path';
import { readFile } from 'node:fs/promises';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { ApiOperation } from '@nestjs/swagger';
import {
  Body,
  Controller,
  ForbiddenException,
  Header,
  NotFoundException,
  StreamableFile,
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

@Roles(UserRole.ADMIN, UserRole.SECTION)
@Permissions(PermissionModule.STUDENT_VERIFICATION, PermissionAction.VIEW)
@Controller(['admin/correction-request', 'section/correction-request'])
export class AdminCorrectionRequestController {
  constructor(
    private readonly correctionRequestService: CorrectionRequestService,
    private readonly staff: SectionStaffServices,
    private readonly config: ConfigService,
  ) {}

  @Get('pending-counts')
  @Roles(UserRole.SECTION)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Count UG corrections and option changes awaiting staff review',
    description: 'Requires student_verification.view. Returns totals only.',
  })
  pendingCounts() {
    return this.correctionRequestService.pendingCounts();
  }

  @Get()
  @ApiOperation({ summary: 'Search correction tickets by number, application or subject' })
  list(
    @Query('status') status: CorrectionRequestStatus | undefined,
    @Query('search') search: string | undefined,
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 25,
  ) {
    return this.correctionRequestService.listForAdmin(
      { status, search },
      page,
      limit,
    );
  }

  @Get(':requestId/attachments/:attachmentId')
  @Roles(UserRole.SECTION)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'View a supporting file from this ticket' })
  async attachment(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @CurrentUser('staffId') staffId: string,
  ) {
    if (!(await this.staff.hasPermission(staffId, PermissionModule.DOCUMENTS, PermissionAction.VIEW))) {
      throw new ForbiddenException('Document viewing permission required');
    }
    const file = await this.correctionRequestService.getAttachment(requestId, attachmentId);
    const root = resolve(this.config.get<string>('UPLOAD_PATH', './uploads'), 'correction');
    const path = resolve(root, '..', file.fileName);
    if (!path.startsWith(root + sep)) throw new NotFoundException('File unavailable');
    const content = await readFile(path).catch(() => {
      throw new NotFoundException('File unavailable');
    });
    return new StreamableFile(content, { type: file.fileType });
  }

  @Get(':requestId')
  getThread(@Param('requestId', new ParseUUIDPipe()) requestId: string) {
    return this.correctionRequestService.getThreadForAdmin(requestId);
  }


  @Roles(UserRole.SECTION)
  @Permissions(PermissionModule.STUDENT_VERIFICATION, PermissionAction.UPDATE)
  @Post(':requestId/messages')
  @UseInterceptors(FilesInterceptor('files', 5, multerOptions))
  reply(
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @CurrentUser('id') reviewerUserId: string,
    @Body() dto: AdminReplyCorrectionRequestDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.correctionRequestService.addReviewerMessage(
      requestId,
      reviewerUserId,
      dto,
      files,
    );
  }

  @ApiOperation({summary:'Review a correction or apply corrected values and mark it fixed',description:'For fixed status, provide corrected marks, profile fields or a document attachment from the same request. Changes are recorded in the request history.'})
  @Roles(UserRole.SECTION)
  @Permissions(PermissionModule.STUDENT_VERIFICATION, PermissionAction.UPDATE)
  @Patch(':requestId/status')
  changeStatus(
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @CurrentUser('id') reviewerUserId: string,
    @Body() body: AdminChangeStatusDto,
  ) {
    return this.correctionRequestService.changeStatus(
      requestId,
      reviewerUserId,
      body,
    );
  }
}
