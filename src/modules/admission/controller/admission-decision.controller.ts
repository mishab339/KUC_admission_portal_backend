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

@Controller('admission')
export class AdmissionDecisionController {
  constructor(
    private readonly reporting: AdmissionDecisionService,
    private readonly claims: ClaimRemovalService,
  ) {}

  @Roles(UserRole.APPLICANT)
  @HttpCode(200)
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
  @Get('withdrawal-requests')
  pendingWithdrawals(@CurrentUser('id') userId: string) {
    return this.reporting.pendingWithdrawals(userId);
  }

  @Roles(UserRole.COLLEGE)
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
  @Post('rounds/:roundId/open')
  open(@Param('roundId', ParseUUIDPipe) roundId: string) {
    return this.reporting.openReporting(roundId);
  }

  @Roles(UserRole.ADMIN)
  @HttpCode(200)
  @Post('rounds/:roundId/close')
  close(@Param('roundId', ParseUUIDPipe) roundId: string) {
    return this.reporting.reconcileNonReportedCandidates(roundId);
  }

  @Roles(UserRole.COLLEGE)
  @HttpCode(200)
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
      dto.remarks,
    );
  }

  @Roles(UserRole.APPLICANT)
  @HttpCode(200)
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
  @Post('defect-memos/:memoId/remove-claim')
  removeClaim(
    @Param('memoId', ParseUUIDPipe) memoId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: RemoveClaimDto,
  ) {
    return this.claims.removeClaim(memoId, userId, dto);
  }
}
