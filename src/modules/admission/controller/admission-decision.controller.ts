import {
  AdmissionReportService,
  type ReportViewer,
} from '../services/admission-report.service';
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
} from '@nestjs/swagger';
import {
  Body,
  Controller,
  HttpCode,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser } from '@/modules/auth/decorator/current-user.decorator';
import { Permissions } from '@/modules/auth/decorator/permissions.decorator';
import { PermissionModule } from '@/modules/section-staffs/enum/permission-module.enum';
import { PermissionAction } from '@/modules/section-staffs/enum/permission-action.enum';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import {
  EndAdmissionDto,
  ReviewWithdrawalDto,
  SubmitDecisionDto,
  VerifyDocumentsDto,
  CancelHigherOptionsDto,
  RemoveClaimDto,
} from '../dto/create-admission.dto';
import { AdmissionDecisionService } from '../services/admission-decision.service';
import { ClaimRemovalService } from '../services/claim-removal.service';

@ApiTags('Admissions and withdrawals')
@ApiBearerAuth('JWT-auth')
@ApiUnauthorizedResponse({ description: 'Missing or expired access token' })
@ApiForbiddenResponse({
  description: 'Insufficient permission or record outside your scope',
})
@ApiBadRequestResponse({
  description: 'Invalid input or action not allowed in the current state',
})
@ApiNotFoundResponse({ description: 'Requested record not found' })
@ApiConflictResponse({
  description: 'Record or workflow state changed. Refresh before retrying.',
})
@Controller('admission')
export class AdmissionDecisionController {
  constructor(
    private readonly reporting: AdmissionDecisionService,
    private readonly reports: AdmissionReportService,
    private readonly claims: ClaimRemovalService,
  ) {}

  @Get('closure')
  @Permissions(PermissionModule.ALLOTMENT, PermissionAction.VIEW)
  @Roles(UserRole.ADMIN, UserRole.COLLEGE, UserRole.SECTION)
  @ApiOperation({ summary: 'Check whether UG admissions are closed' })
  @ApiResponse({ status: 200, schema: { example: { closed: true } } })
  admissionStatus() {
    return this.reports.admissionStatus();
  }

  @Post('close')
  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Close UG admissions after all rounds finish',
    description:
      'Withdrawals and TC and CC processing remain available. Seats vacated after closure cannot be allotted.',
  })
  @ApiResponse({ status: 200, schema: { example: { closed: true } } })
  closeAdmissions(@CurrentUser() viewer: ReportViewer) {
    return this.reports.setAdmissionsClosed(viewer, true);
  }

  @Post('reopen')
  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Reopen UG admissions without changing round deadlines or releasing seats withdrawn after closure',
  })
  @ApiResponse({ status: 200, schema: { example: { closed: false } } })
  reopenAdmissions(@CurrentUser() viewer: ReportViewer) {
    return this.reports.setAdmissionsClosed(viewer, false);
  }

  @Roles(UserRole.APPLICANT)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Request withdrawal without releasing the seat',
    description: 'Access for APPLICANT.',
  })
  @ApiParam({
    name: 'allotmentId',
    format: 'uuid',
    description: 'allotment Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Request withdrawal without releasing the seat',
    content: {
      'application/json': {
        example: {
          allotmentId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'WITHDRAWAL_REQUESTED',
          withdrawalRequest: {
            id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
            status: 'WITHDRAWAL_REQUESTED',
          },
        },
      },
    },
  })
  @Post('allotments/:allotmentId/withdraw')
  withdraw(
    @Param('allotmentId', ParseUUIDPipe) allotmentId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: EndAdmissionDto,
  ) {
    return this.reporting.endAdmission(
      allotmentId,
      userId,
      'APPLICANT',
      dto.reason,
    );
  }

  @Roles(UserRole.COLLEGE, UserRole.ADMIN)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Cancel admission and initiate TC and CC requests',
    description: 'Access for COLLEGE, ADMIN.',
  })
  @ApiParam({
    name: 'allotmentId',
    format: 'uuid',
    description: 'allotment Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Cancel admission and initiate TC and CC requests',
    content: {
      'application/json': {
        example: {
          allotmentId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'ADMISSION_CANCELLED',
          transferCertificateId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          courseConductCertificateId: '2ca7bc20-d79f-43bd-bc42-75270ad6dc89',
        },
      },
    },
  })
  @Post('allotments/:allotmentId/cancel')
  cancelAdmission(
    @Param('allotmentId', ParseUUIDPipe) allotmentId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
    @Body() dto: EndAdmissionDto,
  ) {
    const source = role === UserRole.ADMIN ? 'ADMIN' : 'COLLEGE';
    return this.reporting.endAdmission(allotmentId, userId, source, dto.reason);
  }

  @Roles(UserRole.COLLEGE)
  @ApiOperation({
    summary: 'List pending withdrawals for your college',
    description: 'Access for COLLEGE.',
  })
  @ApiResponse({
    status: 200,
    description: 'List pending withdrawals for your college',
    content: {
      'application/json': {
        example: [
          {
            id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
            withdrawalRequest: {
              id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
              status: 'WITHDRAWAL_REQUESTED',
            },
          },
        ],
      },
    },
  })
  @Get('withdrawal-requests')
  pendingWithdrawals(@CurrentUser('id') userId: string) {
    return this.reporting.pendingWithdrawals(userId);
  }

  @Roles(UserRole.COLLEGE)
  @ApiOperation({
    summary: 'Approve after dues clearance or reject with remarks',
    description: 'Access for COLLEGE.',
  })
  @ApiParam({
    name: 'allotmentId',
    format: 'uuid',
    description: 'allotment Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Approve after dues clearance or reject with remarks',
    content: {
      'application/json': {
        example: {
          allotmentId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'WITHDRAWN',
          transferCertificateId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          courseConductCertificateId: '2ca7bc20-d79f-43bd-bc42-75270ad6dc89',
        },
      },
    },
  })
  @Post('allotments/:allotmentId/withdrawal-review')
  @HttpCode(200)
  reviewWithdrawal(
    @Param('allotmentId', ParseUUIDPipe) allotmentId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: ReviewWithdrawalDto,
  ) {
    return this.reporting.reviewWithdrawal(allotmentId, userId, dto);
  }

  @Roles(UserRole.APPLICANT, UserRole.COLLEGE, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Check withdrawal and independent TC and CC statuses',
    description: 'Access for APPLICANT, COLLEGE, ADMIN.',
  })
  @ApiParam({
    name: 'allotmentId',
    format: 'uuid',
    description: 'allotment Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Check withdrawal and independent TC and CC statuses',
    content: {
      'application/json': {
        example: {
          allotmentId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          admissionStatus: 'PERMANENT_ADMITTED',
          history: [
            {
              id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
              status: 'WITHDRAWAL_REQUESTED',
              reason: 'Joining another college',
            },
          ],
          request: {
            id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
            status: 'WITHDRAWAL_REQUESTED',
          },
          certificate: null,
          courseConductCertificate: null,
        },
      },
    },
  })
  @Get('allotments/:allotmentId/withdrawal')
  withdrawalStatus(
    @Param('allotmentId', ParseUUIDPipe) allotmentId: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('role') role: UserRole,
  ) {
    return this.reporting.withdrawalStatus(allotmentId, userId, role);
  }

  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Open reporting for a published round',
    description: 'Access for ADMIN.',
  })
  @ApiParam({ name: 'roundId', format: 'uuid', description: 'round Id UUID' })
  @ApiResponse({
    status: 200,
    description: 'Open reporting for a published round',
    content: {
      'application/json': {
        example: {
          id: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          status: 'REPORTING_OPEN',
        },
      },
    },
  })
  @Post('rounds/:roundId/open')
  open(@Param('roundId', ParseUUIDPipe) roundId: string) {
    return this.reporting.openReporting(roundId);
  }

  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Close reporting and release unclaimed seats',
    description: 'Access for ADMIN.',
  })
  @ApiParam({ name: 'roundId', format: 'uuid', description: 'round Id UUID' })
  @ApiResponse({
    status: 200,
    description: 'Close reporting and release unclaimed seats',
    content: {
      'application/json': {
        example: { released: 4, rejected: 1, nonReported: 3 },
      },
    },
  })
  @Post('rounds/:roundId/close')
  close(@Param('roundId', ParseUUIDPipe) roundId: string) {
    return this.reporting.reconcileNonReportedCandidates(roundId);
  }

  @Roles(UserRole.COLLEGE)
  @Get('rounds/:roundId/applications/:applicationId/document-checklist')
  @ApiOperation({summary: 'Get the documents to check for this allotment'})
  documentChecklist(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.reporting.documentChecklist(roundId, applicationId, userId);
  }

  @Roles(UserRole.COLLEGE)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Verify original documents at the admitting college',
    description: 'Access for COLLEGE.',
  })
  @ApiParam({ name: 'roundId', format: 'uuid', description: 'round Id UUID' })
  @ApiParam({
    name: 'applicationId',
    format: 'uuid',
    description: 'application Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Verify original documents at the admitting college',
    content: {
      'application/json': {
        example: { collegeVerifiedAt: '2026-08-12T06:00:00.000Z' },
      },
    },
  })
  @Post('rounds/:roundId/applications/:applicationId/verify')
  verify(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: VerifyDocumentsDto,
  ) {
    return this.reporting.verifyDocuments(
      roundId,
      applicationId,
      userId,
      dto.verifiedDocumentCodes,
      dto.remarks,
    );
  }

  @Roles(UserRole.APPLICANT)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Confirm temporary or permanent admission',
    description:
      'Access for APPLICANT. Permanent confirmation creates the admission register entry and returns admissionId and admissionNumber. Temporary admission returns only status and decisionSubmittedAt.',
  })
  @ApiParam({ name: 'roundId', format: 'uuid', description: 'round Id UUID' })
  @ApiParam({
    name: 'applicationId',
    format: 'uuid',
    description: 'application Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Confirm temporary or permanent admission',
    content: {
      'application/json': {
        example: {
          status: 'PERMANENT_ADMITTED',
          decisionSubmittedAt: '2026-08-12T06:00:00.000Z',
          admissionId: '75ec810b-0447-4a87-b34f-bcdf6e735147',
          admissionNumber: 'UG-12345',
        },
      },
    },
  })
  @Post('rounds/:roundId/applications/:applicationId/decision')
  submitDecision(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: SubmitDecisionDto,
  ) {
    return this.reporting.submitAdmissionDecision(
      roundId,
      applicationId,
      userId,
      dto.decision,
    );
  }

  @Roles(UserRole.APPLICANT)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Cancel selected higher preferences',
    description: 'Access for APPLICANT.',
  })
  @ApiParam({ name: 'roundId', format: 'uuid', description: 'round Id UUID' })
  @ApiParam({
    name: 'applicationId',
    format: 'uuid',
    description: 'application Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Cancel selected higher preferences',
    content: {
      'application/json': {
        example: {
          cancelledOptionIds: ['75ec810b-0447-4a87-b34f-bcdf6e735147'],
        },
      },
    },
  })
  @Post('rounds/:roundId/applications/:applicationId/cancel-higher-options')
  cancelHigherOptions(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CancelHigherOptionsDto,
  ) {
    return this.reporting.cancelHigherOptions(
      roundId,
      applicationId,
      userId,
      dto.optionIds,
    );
  }

  @Roles(UserRole.APPLICANT)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Request reconsideration after verification rejection',
    description: 'Access for APPLICANT.',
  })
  @ApiParam({ name: 'roundId', format: 'uuid', description: 'round Id UUID' })
  @ApiParam({
    name: 'applicationId',
    format: 'uuid',
    description: 'application Id UUID',
  })
  @ApiResponse({
    status: 200,
    description: 'Request reconsideration after verification rejection',
    content: {
      'application/json': {
        example: { reconsiderationRequestedAt: '2026-08-12T06:00:00.000Z' },
      },
    },
  })
  @Post('rounds/:roundId/applications/:applicationId/reconsider')
  reconsider(
    @Param('roundId', ParseUUIDPipe) roundId: string,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.reporting.requestReconsideration(
      roundId,
      applicationId,
      userId,
    );
  }

  @Permissions(PermissionModule.DOCUMENTS, PermissionAction.APPROVE)
  @Roles(UserRole.SECTION, UserRole.ADMIN)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Remove an unsupported claim after a defect memo',
    description:
      'Access for SECTION, ADMIN. Section staff need documents.approve.',
  })
  @ApiParam({ name: 'memoId', format: 'uuid', description: 'memo Id UUID' })
  @ApiResponse({
    status: 200,
    description: 'Remove an unsupported claim after a defect memo',
    content: {
      'application/json': {
        example: {
          removedClaim: 'EWS',
          optionsReevaluated: 2,
          reviewRankings: true,
        },
      },
    },
  })
  @Post('defect-memos/:memoId/remove-claim')
  removeClaim(
    @Param('memoId', ParseUUIDPipe) memoId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: RemoveClaimDto,
  ) {
    return this.claims.removeClaim(memoId, userId, dto);
  }
}
