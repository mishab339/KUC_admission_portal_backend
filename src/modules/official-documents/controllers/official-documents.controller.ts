import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiUnauthorizedResponse,
  ApiNotFoundResponse,
  ApiConflictResponse,
  ApiParam,
  ApiBody,
  ApiConsumes,
  ApiQuery,
} from '@nestjs/swagger';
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
  DuplicateTcDto,
  IssueTcDto,
  RequestTcDto,
  RevokeTcDto,
} from '@/modules/official-documents/dto/transfer-certificate.dto';

@ApiTags('Official documents')
@ApiBadRequestResponse({
  description: 'Invalid input or action not allowed in the current state',
})
@ApiNotFoundResponse({ description: 'Requested record not found' })
@ApiConflictResponse({
  description: 'Record or workflow state changed. Refresh before retrying.',
})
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

  @ApiOperation({
    summary: 'Review a recognition certificate',
    description: 'Access for COLLEGE.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({
    name: 'allotmentId',
    format: 'uuid',
    description: 'allotment Id UUID',
  })
  @ApiResponse({
    status: 201,
    description: 'Review a recognition certificate',
    content: {
      'application/json': {
        example: {
          recognitionReview: { decision: 'VERIFIED' },
          requiresDefectMemo: false,
        },
      },
    },
  })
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

  @ApiOperation({
    summary: 'Issue a recognition defect memo',
    description: 'Access for COLLEGE.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({
    name: 'allotmentId',
    format: 'uuid',
    description: 'allotment Id UUID',
  })
  @ApiResponse({
    status: 201,
    description: 'Issue a recognition defect memo',
    content: {
      'application/json': {
        example: { id: '75ec810b-0447-4a87-b34f-bcdf6e735147' },
      },
    },
  })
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
  @ApiOperation({
    summary: 'Verify a document using its signed QR link',
    description:
      'Public verification. Use the serial and signature from the QR link.',
  })
  @ApiQuery({ name: 'serial', type: String, example: 'TC/2026/ABC/000001' })
  @ApiQuery({
    name: 'sig',
    type: String,
    description: 'Signature from the verification link',
  })
  @ApiResponse({
    status: 200,
    description: 'Verify a document using its signed QR link',
    content: {
      'application/json': {
        example: {
          valid: true,
          serialNumber: 'TC/2026/ABC/000001',
          status: 'ISSUED',
        },
      },
    },
  })
  @Get('verify')
  verifyDocument(@Query('serial') serial: string, @Query('sig') sig: string) {
    return this.verificationService.verify(serial, sig);
  }

  // ==================== ALLOTMENT MEMO ====================

  @Permissions(GrantModule.DOCUMENTS, GrantAction.EXPORT)
  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.SECTION, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Download an allotment memo',
    description: 'Access for APPLICANT, COLLEGE, SECTION, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({
    name: 'allotmentId',
    format: 'uuid',
    description: 'allotment Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Download an allotment memo',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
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

  @Permissions(GrantModule.DOCUMENTS, GrantAction.VIEW)
  @Roles(UserRole.COLLEGE, UserRole.SECTION, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Look up an allotment memo by number',
    description: 'Access for COLLEGE, SECTION, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiQuery({ name: 'memoNumber', type: String, required: true })
  @ApiResponse({
    status: 200,
    description: 'Look up an allotment memo by number',
  })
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

  @Permissions(GrantModule.DOCUMENTS, GrantAction.CREATE)
  @Roles(UserRole.SECTION, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Issue a defect memo',
    description: 'Access for SECTION, COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiResponse({
    status: 201,
    description: 'Issue a defect memo',
    content: {
      'application/json': {
        example: { id: '75ec810b-0447-4a87-b34f-bcdf6e735147', status: 'OPEN' },
      },
    },
  })
  @Post('defect-memos')
  issueDefectMemo(
    @Body() dto: CreateDefectMemoDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.defectMemoService.issueDefectMemo(dto, actor);
  }

  @Permissions(GrantModule.DOCUMENTS, GrantAction.VIEW)
  @Roles(UserRole.APPLICANT, UserRole.SECTION, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'List defect memos for an application',
    description: 'Access for APPLICANT, SECTION, COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({
    name: 'applicationId',
    format: 'uuid',
    description: 'application Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'List defect memos for an application',
    content: {
      'application/json': {
        example: [
          { id: '75ec810b-0447-4a87-b34f-bcdf6e735147', status: 'OPEN' },
        ],
      },
    },
  })
  @Get('defect-memos/application/:applicationId')
  listDefectMemosForApplication(
    @Param('applicationId', new ParseUUIDPipe()) applicationId: string,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.defectMemoService.listForApplication(applicationId, actor);
  }

  @Permissions(GrantModule.DOCUMENTS, GrantAction.EXPORT)
  @Roles(UserRole.APPLICANT, UserRole.SECTION, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Download a defect memo',
    description: 'Access for APPLICANT, SECTION, COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({ name: 'memoId', format: 'uuid', description: 'memo Id UUID' })
  @ApiResponse({
    status: 200,
    description: 'Download a defect memo',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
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
  @ApiOperation({
    summary: 'Upload a corrected document',
    description: 'Access for APPLICANT.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({ name: 'memoId', format: 'uuid', description: 'memo Id UUID' })
  @ApiParam({ name: 'itemId', format: 'uuid', description: 'item Id UUID' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        applicantNote: { type: 'string', maxLength: 500 },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Upload a corrected document' })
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

  @Permissions(GrantModule.DOCUMENTS, GrantAction.UPDATE)
  @Roles(UserRole.SECTION, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Reopen a defect memo for reconsideration',
    description: 'Access for SECTION, COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({ name: 'memoId', format: 'uuid', description: 'memo Id UUID' })
  @ApiResponse({
    status: 201,
    description: 'Reopen a defect memo for reconsideration',
  })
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
  @ApiOperation({
    summary: 'Review corrected documents',
    description:
      'Access for SECTION, ADMIN. Section staff need documents.approve.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({ name: 'memoId', format: 'uuid', description: 'memo Id UUID' })
  @ApiResponse({ status: 201, description: 'Review corrected documents' })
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
  @ApiOperation({
    summary: 'Request or retrieve a transfer certificate',
    description: 'Access for APPLICANT, COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiResponse({
    status: 201,
    description: 'Request or retrieve a transfer certificate',
    content: {
      'application/json': {
        example: {
          id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'REQUESTED',
        },
      },
    },
  })
  @Post('transfer-certificates/request')
  requestTc(@Body() dto: RequestTcDto, @CurrentUser() actor: AuthActor) {
    return this.tcService.requestTc(dto, actor);
  }

  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Issue the TC after dues clearance',
    description: 'Access for COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({ name: 'tcId', format: 'uuid', description: 'tc Id UUID' })
  @ApiResponse({
    status: 201,
    description: 'Issue the TC after dues clearance',
    content: {
      'application/json': {
        example: {
          id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'ISSUED',
          tcNumber: 'TC/2026/ABC/000001',
        },
      },
    },
  })
  @Post('transfer-certificates/:tcId/issue')
  issueTc(
    @Param('tcId', new ParseUUIDPipe()) tcId: string,
    @Body() dto: IssueTcDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.tcService.issueTc(tcId, dto, actor);
  }

  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Issue a duplicate TC',
    description: 'Access for COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({ name: 'tcId', format: 'uuid', description: 'tc Id UUID' })
  @ApiResponse({
    status: 201,
    description: 'Issue a duplicate TC',
    content: {
      'application/json': { example: { status: 'ISSUED', isDuplicate: true } },
    },
  })
  @Post('transfer-certificates/:tcId/duplicate')
  issueDuplicateTc(
    @Param('tcId', new ParseUUIDPipe()) tcId: string,
    @CurrentUser() actor: AuthActor,
    @Body() dto: DuplicateTcDto,
  ) {
    return this.tcService.issueDuplicateTc(tcId, actor, dto?.expectedDuplicateCount);
  }

  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Revoke a transfer certificate',
    description: 'Access for ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({ name: 'tcId', format: 'uuid', description: 'tc Id UUID' })
  @ApiResponse({
    status: 201,
    description: 'Revoke a transfer certificate',
    content: {
      'application/json': {
        example: {
          id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'REVOKED',
        },
      },
    },
  })
  @Post('transfer-certificates/:tcId/revoke')
  revokeTc(
    @Param('tcId', new ParseUUIDPipe()) tcId: string,
    @Body() dto: RevokeTcDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.tcService.revokeTc(tcId, dto, actor);
  }

  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Download the issued TC',
    description: 'Access for APPLICANT, COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({ name: 'tcId', format: 'uuid', description: 'tc Id UUID' })
  @ApiResponse({
    status: 200,
    description: 'Download the issued TC',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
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
  @ApiOperation({
    summary: 'Request or retrieve a course and conduct certificate',
    description: 'Access for APPLICANT, COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiResponse({
    status: 201,
    description: 'Request or retrieve a course and conduct certificate',
    content: {
      'application/json': {
        example: {
          id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'REQUESTED',
        },
      },
    },
  })
  @Post('course-conduct-certificates/request')
  requestConductCertificate(
    @Body() dto: RequestConductCertificateDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.conductCertificates.request(dto.allotmentId, actor);
  }
  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Issue the CC with the study period and conduct assessment',
    description: 'Access for COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Course and conduct certificate UUID',
  })
  @ApiResponse({
    status: 201,
    description: 'Issue the CC with the study period and conduct assessment',
    content: {
      'application/json': {
        example: {
          id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'ISSUED',
          certificateNumber: 'CC/2026/ABC/000001',
          issuedAt: '2026-08-12T06:00:00.000Z',
        },
      },
    },
  })
  @Post('course-conduct-certificates/:id/issue')
  issueConductCertificate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueConductCertificateDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.conductCertificates.issue(id, dto, actor);
  }
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Revoke the CC independently of the TC',
    description: 'Access for ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Course and conduct certificate UUID',
  })
  @ApiResponse({
    status: 201,
    description: 'Revoke the CC independently of the TC',
    content: {
      'application/json': {
        example: {
          id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'REVOKED',
        },
      },
    },
  })
  @Post('course-conduct-certificates/:id/revoke')
  revokeConductCertificate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevokeConductCertificateDto,
    @CurrentUser() actor: AuthActor,
  ) {
    return this.conductCertificates.revoke(id, dto.revokedReason, actor);
  }
  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Download the issued CC',
    description: 'Access for APPLICANT, COLLEGE, ADMIN.',
  })
  @ApiBearerAuth('JWT-auth')
  @ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
  @ApiForbiddenResponse({
    description: 'Insufficient permission or record outside your scope',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'Course and conduct certificate UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Download the issued CC',
    content: {
      'application/pdf': { schema: { type: 'string', format: 'binary' } },
    },
  })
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
