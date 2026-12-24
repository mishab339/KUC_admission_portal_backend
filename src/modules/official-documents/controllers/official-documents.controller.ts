import { CourseConductCertificateService } from '../services/course-conduct-certificate.service';
import {
  RequestConductCertificateDto,
  IssueConductCertificateDto,
  RevokeConductCertificateDto,
} from '../dto/course-conduct-certificate.dto';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule as GrantModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction as GrantAction } from '@/modules/section-staffs/enum/permission-action.enum';
import {
  RecognitionReviewDto,
  RecognitionDefectMemoDto,
} from '../dto/recognition-review.dto';
import { RecognitionCertificateService } from '@/modules/official-documents/services/recognition-certificate.service';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Roles } from '@/common/decorators/roles.decorator';
import { Public } from '@/common/decorators/public.decorator';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  AllotmentMemoService,
  AuthActor,
} from '@/modules/official-documents/services/allotment-memo.service';
import { DefectMemoService } from '@/modules/official-documents/services/defect-memo.service';
import { TransferCertificateService } from '@/modules/official-documents/services/transfer-certificate.service';
import { DocumentVerificationService } from '@/modules/official-documents/services/document-verification.service';
import {
  CreateDefectMemoDto,
  RectifyDefectItemDto,
  ReviewDefectMemoDto,
} from '@/modules/official-documents/dto/defect-memo.dto';
import {
  IssueTcDto,
  RequestTcDto,
  RevokeTcDto,
} from '@/modules/official-documents/dto/transfer-certificate.dto';

@Controller('official-documents')
export class OfficialDocumentsController {
  constructor(
    private readonly allotmentMemoService: AllotmentMemoService,
    private readonly defectMemoService: DefectMemoService,
    private readonly conductCertificates: CourseConductCertificateService,
    private readonly tcService: TransferCertificateService,
    private readonly recognitionService: RecognitionCertificateService,
    private readonly verificationService: DocumentVerificationService,
  ) {}

  @Post('allotments/:allotmentId/recognition-review')
  @Roles(UserRole.COLLEGE)
  reviewRecognitionCertificate(
    @Param('allotmentId', ParseUUIDPipe) allotmentId: string,
    @Body() dto: RecognitionReviewDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.recognitionService.reviewCertificate(
      allotmentId,
      dto.decision,
      actor,
    );
  }

  @Post('allotments/:allotmentId/recognition-defect-memo')
  @Roles(UserRole.COLLEGE)
  issueRecognitionDefectMemo(
    @Param('allotmentId', ParseUUIDPipe) allotmentId: string,
    @Body() dto: RecognitionDefectMemoDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.defectMemoService.issueRecognitionDefectMemo(
      allotmentId,
      dto.dueDate,
      actor,
    );
  }

  // ==================== PUBLIC QR VERIFICATION ====================

  @Public()
  @Get('verify')
  verifyDocument(@Query('serial') serial: string, @Query('sig') sig: string) {
    return this.verificationService.verify(serial, sig);
  }

  // ==================== ALLOTMENT MEMO ====================

  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.SECTION, UserRole.ADMIN)
  @Get('allotment-memos/:allotmentId/pdf')
  async downloadAllotmentMemo(
    @Param('allotmentId', new ParseUUIDPipe()) allotmentId: string,
    @CurrentUser() actor: AuthActor,
    @Res() res: Response,
  ) {
    const { buffer, fileName } =
      await this.allotmentMemoService.getOrIssueMemoPdf(allotmentId, actor);
    this.sendPdf(res, buffer, fileName);
  }

  @Roles(UserRole.COLLEGE, UserRole.SECTION, UserRole.ADMIN)
  @Get('allotment-memos/lookup')
  lookupAllotmentMemoForAdmission(
    @Query('memoNumber') memoNumber: string,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.allotmentMemoService.lookupForCollegeAdmission(
      memoNumber,
      actor,
    );
  }

  // ==================== DEFECT MEMO ====================

  @Roles(UserRole.SECTION, UserRole.COLLEGE, UserRole.ADMIN)
  @Post('defect-memos')
  issueDefectMemo(
    @Body() dto: CreateDefectMemoDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.defectMemoService.issueDefectMemo(dto, actor);
  }

  @Roles(UserRole.APPLICANT, UserRole.SECTION, UserRole.COLLEGE, UserRole.ADMIN)
  @Get('defect-memos/application/:applicationId')
  listDefectMemosForApplication(
    @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.defectMemoService.listForApplication(applicationId, actor);
  }

  @Roles(UserRole.APPLICANT, UserRole.SECTION, UserRole.COLLEGE, UserRole.ADMIN)
  @Get('defect-memos/:memoId/pdf')
  async downloadDefectMemo(
    @Param('memoId', new ParseUUIDPipe()) memoId: string,
    @CurrentUser() actor: AuthActor,
    @Res() res: Response,
  ) {
    const { buffer, fileName } = await this.defectMemoService.getMemoPdf(
      memoId,
      actor,
    );
    this.sendPdf(res, buffer, fileName);
  }

  @Roles(UserRole.APPLICANT)
  @Post('defect-memos/:memoId/items/:itemId/rectify')
  @UseInterceptors(FileInterceptor('file'))
  rectifyDefectItem(
    @Param('memoId', new ParseUUIDPipe()) memoId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: RectifyDefectItemDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.defectMemoService.rectifyDefectItem(
      memoId,
      itemId,
      file,
      dto.applicantNote,
      actor,
    );
  }

  @Roles(UserRole.SECTION, UserRole.COLLEGE, UserRole.ADMIN)
  @Post('defect-memos/:memoId/reopen')
  reopenForReconsideration(
    @Param('memoId', ParseUUIDPipe) memoId: string,
    @Body() dto: RecognitionDefectMemoDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.defectMemoService.reopenForReconsideration(
      memoId,
      dto.dueDate,
      actor,
    );
  }

  @Permissions(GrantModule.DOCUMENTS, GrantAction.APPROVE)
  @Roles(UserRole.SECTION, UserRole.ADMIN)
  @Post('defect-memos/:memoId/review')
  reviewDefectMemo(
    @Param('memoId', new ParseUUIDPipe()) memoId: string,
    @Body() dto: ReviewDefectMemoDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.defectMemoService.reviewDefectMemo(memoId, dto, actor);
  }

  // ==================== TRANSFER CERTIFICATE (TC) ====================

  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.ADMIN)
  @Post('transfer-certificates/request')
  requestTc(@Body() dto: RequestTcDto, @CurrentUser() actor: AuthActor) {
    return this.tcService.requestTc(dto, actor);
  }

  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @Post('transfer-certificates/:tcId/issue')
  issueTc(
    @Param('tcId', new ParseUUIDPipe()) tcId: string,
    @Body() dto: IssueTcDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.tcService.issueTc(tcId, dto, actor);
  }

  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @Post('transfer-certificates/:tcId/duplicate')
  issueDuplicateTc(
    @Param('tcId', new ParseUUIDPipe()) tcId: string,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.tcService.issueDuplicateTc(tcId, actor);
  }

  @Roles(UserRole.ADMIN)
  @Post('transfer-certificates/:tcId/revoke')
  revokeTc(
    @Param('tcId', new ParseUUIDPipe()) tcId: string,
    @Body() dto: RevokeTcDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.tcService.revokeTc(tcId, dto, actor);
  }

  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.ADMIN)
  @Get('transfer-certificates/:tcId/pdf')
  async downloadTc(
    @Param('tcId', new ParseUUIDPipe()) tcId: string,
    @CurrentUser() actor: AuthActor,
    @Res() res: Response,
  ) {
    const { buffer, fileName } = await this.tcService.getTcPdf(tcId, actor);
    this.sendPdf(res, buffer, fileName);
  }

  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.ADMIN)
  @Post('course-conduct-certificates/request')
  requestConductCertificate(
    @Body() dto: RequestConductCertificateDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.conductCertificates.request(dto.allotmentId, actor);
  }
  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @Post('course-conduct-certificates/:id/issue')
  issueConductCertificate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueConductCertificateDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.conductCertificates.issue(id, dto, actor);
  }
  @Roles(UserRole.ADMIN)
  @Post('course-conduct-certificates/:id/revoke')
  revokeConductCertificate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevokeConductCertificateDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.conductCertificates.revoke(id, dto.revokedReason, actor);
  }
  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.ADMIN)
  @Get('course-conduct-certificates/:id/pdf')
  async downloadConductCertificate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthActor,
    @Res() res: Response,
  ) {
    const { buffer, fileName } = await this.conductCertificates.download(
      id,
      actor,
    );
    this.sendPdf(res, buffer, fileName);
  }

  private sendPdf(res: Response, buffer: Buffer, fileName: string): void {
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Content-Length': buffer.length,
      'Cache-Control': 'private, no-store',
    });
    res.send(buffer);
  }
}
