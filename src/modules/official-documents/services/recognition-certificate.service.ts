import { lockReportingRound, requireSeatReportingWindow } from '@/modules/admission/services/reporting-window';
import { requireOpenAdmissions } from '@/modules/admission/services/admission-closure';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import {
  AcademicLevel,
  ApplicantAcademic,
} from '@/modules/academics/entities/applicant-academic.entity';
import {
  Allotment,
  AllotmentStatus,
} from '@/modules/allotment/entities/allotment.gemini.entity';
import { UserRole } from '@/modules/users/enums/user-role.enum';
import type { AuthActor } from './allotment-memo.service';
import { RecognitionDecision } from '../dto/recognition-review.dto';

async function loadQualification(
  manager: EntityManager,
  applicationId: string,
) {
  const academic = await manager.findOne(ApplicantAcademic, {
    where: { applicationId, levelType: AcademicLevel.HIGHER_SECONDARY },
    relations: { educationBoard: true },
    lock: { mode: 'pessimistic_read' },
  });
  if (!academic?.educationBoard)
    throw new BadRequestException('Missing qualifying board');
  return academic;
}

function isRecognized(decision: string, boardCode: string) {
  if (decision === RecognitionDecision.VERIFIED) return true;
  return (
    boardCode === 'OTHERS' &&
    [
      RecognitionDecision.NIOS,
      RecognitionDecision.KERALA_LITERACY_MISSION,
      RecognitionDecision.STATE_CENTRAL_EQUIVALENT,
    ].some((exemption) => exemption === decision)
  );
}

export async function requireRecognitionCertificate(
  manager: EntityManager,
  allotment: Allotment,
) {
  const academic = await loadQualification(manager, allotment.applicationId);
  if (academic.educationBoard.requiresRecognitionCertificate === false) return;
  const review = allotment.recognitionReview;
  if (
    !review ||
    review.boardId !== academic.boardId ||
    review.academicRecordId !== academic.id ||
    !isRecognized(review.decision, academic.educationBoard.code)
  ) {
    throw new BadRequestException(
      'College verification of university recognition is required before admission',
    );
  }
}

@Injectable()
export class RecognitionCertificateService {
  constructor(private readonly dataSource: DataSource) {}

  async reviewCertificate(
    allotmentId: string,
    decision: RecognitionDecision,
    actor: AuthActor,
  ) {
    if (actor.role !== UserRole.COLLEGE || !actor.id)
      throw new ForbiddenException();
    return this.dataSource.transaction(async (manager) => {
      await requireOpenAdmissions(manager);
      const seat = await manager.findOneBy(Allotment, { id: allotmentId, isTrial: false });
      if (!seat) throw new NotFoundException('Allotment not found');
      const round = await lockReportingRound(manager, seat.roundId);
      await requireSeatReportingWindow(manager, round, seat.allottedQuota);
      const allotment = await manager.findOne(Allotment, {
        where: { id: allotmentId },
        relations: { collegeCourse: { college: true } },
        lock: { mode: 'pessimistic_write' },
      });
      if (!allotment) throw new NotFoundException('Allotment not found');
      if (allotment.collegeCourse.college.userId !== actor.id)
        throw new ForbiddenException('Allotment belongs to another college');
      if (allotment.status !== AllotmentStatus.ALLOTTED)
        throw new BadRequestException('Allotment is not awaiting admission');
      const academic = await loadQualification(
        manager,
        allotment.applicationId,
      );
      if (academic.educationBoard.requiresRecognitionCertificate === false)
        throw new BadRequestException('This board is already exempt');
      const requiresDefectMemo =
        decision === RecognitionDecision.INVALID ||
        decision === RecognitionDecision.MISSING;
      if (
        !requiresDefectMemo &&
        !isRecognized(decision, academic.educationBoard.code)
      )
        throw new BadRequestException('Exemption does not apply to this board');
      const recognitionReview = {
        decision,
        boardId: academic.boardId,
        academicRecordId: academic.id,
        reviewedBy: actor.id,
        reviewedAt: new Date().toISOString(),
      };
      await manager.update(Allotment, allotment.id, { recognitionReview, collegeVerifiedAt: null, collegeVerifiedBy: null });
      return { recognitionReview, requiresDefectMemo };
    });
  }
}
