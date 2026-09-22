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
import { CorrectionRequestService } from '../services/correction-request.service';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { multerOptions } from '../config/correction-attatchement-multer.config';
import { CurrentUser } from '../../auth/decorator/current-user.decorator';
import {
  AddMessageDto,
  CreateCorrectionRequestDto,
} from '../dto/correction-request.dto';
import { ApplicationService } from '../../applications/services/application.service';
import { FilesService } from '../../files/services/files.service';

function toFileInfo(files: Express.Multer.File[] = []) {
  return files.map((f) => ({
    originalFileName: f.originalname,
    storedFileName: f.filename,
    filePath: f.path,
    mimeType: f.mimetype,
    fileSizeBytes: f.size,
  }));
}

@Controller('applications/correction-requests')
export class CorrectionRequestController {
  constructor(
    private readonly correctionRequestService: CorrectionRequestService,
    private readonly applicationService: ApplicationService,
  ) {}
  /** multipart/form-data: subject, category, description, files[] */
  @Post()
  @UseInterceptors(FilesInterceptor('files', 5))
  async create(
    // @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCorrectionRequestDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const application =
      await this.applicationService.getApplicationByUserId(userId);
    return this.correctionRequestService.createRequest(
      application.id,
      userId,
      dto,
      // toFileInfo(files)
      files,
    );
  }

  @Get()
  findAll(
    @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.correctionRequestService.listForStudent(applicationId, userId);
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
