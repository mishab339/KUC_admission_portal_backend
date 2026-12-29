import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import { ApplicantService } from '@/modules/applicant/applicant.service';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { mapIndexResultToFields } from '@/modules/applicant-option/mappers/applicant-index.mapper';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import {
  DefectMemo,
  DefectMemoStatus,
  DefectItemStatus,
} from '@/modules/official-documents/entities/defect-memo.entity';
import { AdmissionClaim, RemoveClaimDto } from '../dto/create-admission.dto';

@Injectable()
export class ClaimRemovalService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly applicants: ApplicantService,
    private readonly indexCalculation: IndexCalculationService,
  ) {}

  removeClaim(memoId: string, userId: string, dto: RemoveClaimDto) {
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const memo = await manager.findOneOrFail(DefectMemo, {
        where: { id: memoId },
        relations: { items: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !memo.allotmentId ||
        memo.status === DefectMemoStatus.VERIFIED_CLEARED ||
        memo.items.length !== 1 ||
        memo.snapshotData.claim !== dto.claim
      )
        throw new BadRequestException(
          'Select an unresolved memo for this exact claim',
        );
      const applicationId = memo.applicationId;
      const allotment = await manager.findOneOrFail(Allotment, {
        where: { id: memo.allotmentId, applicationId, isTrial: false },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        allotment.status !== AllotmentStatus.REJECTED_VERIFICATION ||
        !allotment.reconsiderationRequestedAt
      )
        throw new BadRequestException(
          'Student reconsideration request required',
        );
      const reservation = await manager.findOneOrFail(ApplicantReservation, {
        where: { applicationId },
        relations: { category: true },
        lock: { mode: 'pessimistic_write' },
      });
      const active = {
        CATEGORY:
          !reservation.isCategoryClaimRejected &&
          !['GENERAL', 'OTHERS'].includes(reservation.category.code),
        EWS: reservation.isEws,
        PWBD: reservation.isPwbd,
        NCC: reservation.hasNcc,
        NSS: reservation.hasNss,
        SPC: reservation.hasSpc,
        SCOUTS: reservation.hasScouts,
        EX_SERVICE: reservation.isExServiceDependent,
      };
      if (!active[dto.claim])
        throw new BadRequestException('Claim is not active');
      switch (dto.claim) {
        case AdmissionClaim.CATEGORY:
          reservation.isCategoryClaimRejected = true;
          break;
        case AdmissionClaim.EWS:
          reservation.isEws = false;
          break;
        case AdmissionClaim.PWBD:
          reservation.isPwbd = false;
          break;
        case AdmissionClaim.NCC:
          reservation.hasNcc = false;
          reservation.nccCertificateType = null;
          reservation.nccCertNo = null;
          break;
        case AdmissionClaim.NSS:
          reservation.hasNss = false;
          reservation.nssCertNo = null;
          break;
        case AdmissionClaim.SPC:
          reservation.hasSpc = false;
          reservation.spcCertNo = null;
          break;
        case AdmissionClaim.SCOUTS:
          reservation.hasScouts = false;
          reservation.hasRajyamudraOrNanmamudra = false;
          break;
        case AdmissionClaim.EX_SERVICE:
          reservation.isExServiceDependent = false;
          break;
      }
      const optionsReevaluated = await this.saveAndReevaluateOptions(
        manager,
        reservation,
      );
      const item = memo.items[0];
      item.itemStatus = DefectItemStatus.REJECTED;
      item.reviewNote =
        'Claim removed by ' + userId + ' (' + dto.claim + '): ' + dto.reason;
      memo.status = DefectMemoStatus.VERIFIED_CLEARED;
      memo.clearedAt = new Date();
      await manager.save(DefectMemo, memo);
      return {
        removedClaim: dto.claim,
        optionsReevaluated,
        reviewRankings: true,
      };
    });
  }

  async restoreCategoryClaim(manager: EntityManager, applicationId: string) {
    const reservation = await manager.findOneOrFail(ApplicantReservation, {
      where: { applicationId },
      relations: { category: true },
      lock: { mode: 'pessimistic_write' },
    });
    if (!reservation.isCategoryClaimRejected) return false;
    reservation.isCategoryClaimRejected = false;
    await this.saveAndReevaluateOptions(manager, reservation);
    return true;
  }

  private async saveAndReevaluateOptions(
    manager: EntityManager,
    reservation: ApplicantReservation,
  ) {
    const applicationId = reservation.applicationId;
    await manager.save(ApplicantReservation, reservation);
    const context =
      await this.applicants.getApplicantEligibilityAndIndexingData(
        applicationId,
        reservation,
      );
    const options = await manager.find(ApplicantOption, {
      where: { applicationId, isActive: true },
      relations: { collegeCourse: true },
    });
    for (const option of options) {
      const { courseId, collegeId } = option.collegeCourse;
      const result = await this.indexCalculation.evaluateOptionIndexMark(
        courseId,
        collegeId,
        context,
      );
      const updated = await manager.update(
        ApplicantIndex,
        { applicantOptionId: option.id },
        {
          ...mapIndexResultToFields(result),
          computationRequestId: null,
          computedAt: new Date(),
          errorMessage: null,
        },
      );
      if (updated.affected !== 1)
        throw new BadRequestException('Missing stored index for ' + option.id);
    }
    return options.length;
  }
}
