import { ApiApplicationSelection, SelectedApplicationId } from '@/modules/applications/selected-application';
import { Roles } from '@/modules/auth/decorator/role.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { CorrectionRequestService } from '@/modules/correction/services/correction-request.service';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { multerOptions } from '@/modules/correction/config/correction-attatchement-multer.config';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import {
  AddMessageDto,
  CreateCorrectionRequestDto,
} from '@/modules/correction/dto/correction-request.dto';
import { ApplicationService } from '@/modules/applications/services/application.service';
import { FilesService } from '@/modules/files/services/files.service';

function toFileInfo(files: Express.Multer.File[] = []) {
  return files.map((f) => ({
    originalFileName: f.originalname,
    storedFileName: f.filename,
    filePath: f.path,
    mimeType: f.mimetype,
    fileSizeBytes: f.size,
  }));
}

@Roles(UserRole.APPLICANT)
@Controller('applications/correction-requests')
export class CorrectionRequestController {
  constructor(
    private readonly correctionRequestService: CorrectionRequestService,
    private readonly applicationService: ApplicationService,
  ) {}
  /** multipart/form-data: subject, category, description, files[] */
  @ApiApplicationSelection()
  @Post()
  @UseInterceptors(FilesInterceptor('files', 5))
  async create(
    // @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined,
    @Body() dto: CreateCorrectionRequestDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    return this.correctionRequestService.createRequest(
      application.id,
      userId,
      dto,
      // toFileInfo(files)
      files,
    );
  }

  @ApiApplicationSelection()
  @Get()
  async findAll(@CurrentUser('id') userId: string,
    @SelectedApplicationId() selectedApplicationId: string | undefined) {
    const application = await this.applicationService.getApplicationByUserId(userId, selectedApplicationId);
    return this.correctionRequestService.listForStudent(application.id, userId);
  }

  @Get(':requestId')
  getThread(
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.correctionRequestService.getThreadForStudent(requestId, userId);
  }

  /** multipart/form-data: body, files[] — follow-up message on an existing thread */
  @Post(':requestId/messages')
  @UseInterceptors(FilesInterceptor('files', 5, multerOptions))
  addMessage(
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @CurrentUser('id') userId: string,
    @Body() body: AddMessageDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    
    return this.correctionRequestService.addStudentMessage(
      requestId,
      userId,
      body,
      files
    );
  }
}
