import { BadRequestException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, In } from 'typeorm';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { Allotment, AllotmentStatus } from '@/modules/allotment/entities/allotment.gemini.entity';
import { ApplicationType } from '@/modules/applications/enum/application-type.enum';
import { FileCategory } from '@/modules/files/enums/file-category.enum';
import { AdmissionClaim } from '@/modules/admission/dto/create-admission.dto';
import { DefectItemStatus, DefectMemo, DefectMemoItem, DefectMemoStatus } from '../entities/defect-memo.entity';

interface MemoRow {
  memoId: string | null;
  applicationId: string;
  applicationNumber: string;
  name: string | null;
  college: string | null;
  course: string | null;
  allotmentId: string | null;
  allotmentStatus: AllotmentStatus | null;
  requestedAt: Date | null;
  verificationRemarks: string | null;
}

@Injectable()
export class SectionDefectMemoService {
  constructor(private readonly database: DataSource, private readonly config: ConfigService) {}

  private rows(reconsideration: boolean) {
    // Start with the student request so a missing memo cannot hide it.
    const query = this.database.createQueryBuilder();
    if (reconsideration) {
      query.from(Allotment, 'seat')
        .innerJoin('seat.application', 'application')
        .leftJoin(DefectMemo, 'memo', 'memo.allotmentId = seat.id AND memo.applicationId = application.id')
        .where('seat.reconsiderationRequestedAt IS NOT NULL AND seat.isTrial = false');
    } else {
      query.from(DefectMemo, 'memo')
        .innerJoin('memo.application', 'application')
        .leftJoin('memo.allotment', 'seat')
        .where('(seat.id IS NULL OR seat.isTrial = false)');
    }
    return query.leftJoin('application.applicantProfile', 'profile')
      .leftJoin('seat.collegeCourse', 'mapping')
      .leftJoin('mapping.college', 'college')
      .leftJoin('mapping.course', 'course')
      .andWhere('application.applicationType IN (:...types)', { types: [String(ApplicationType.UG), 'UG'] });
  }

  filters() {
    return this.rows(false).select('college.collegeName', 'college')
      .addSelect('course.courseName', 'course')
      .andWhere('college.id IS NOT NULL AND course.id IS NOT NULL')
      .distinct(true).orderBy('college.collegeName').addOrderBy('course.courseName')
      .getRawMany<{ college: string; course: string }>();
  }

  async list(page: number, view: string, search = '', status = '', college = '', course = '', scope?: { userId: string; collegeId: string; programme: string }) {
    const pageSize = 10;
    if (!Number.isSafeInteger(page * pageSize) || page < 1 ||
        !['memos', 'reconsideration'].includes(view) ||
        ![search, status, college, course].every(value => typeof value === 'string') ||
        (status && !(view === 'reconsideration' && status === 'pending') && !Object.values(DefectMemoStatus).includes(status as DefectMemoStatus))) {
      throw new BadRequestException('Invalid memo filters or page');
    }
    const reconsideration = view === 'reconsideration';
    const query = this.rows(reconsideration);
    if (scope) {
      if (!scope.userId || !scope.collegeId || typeof scope.programme !== 'string')
        throw new BadRequestException('College account and programme filter required');
      query.andWhere('college.id = :collegeId AND college.userId = :owner AND college.isActive = true',
        { collegeId: scope.collegeId, owner: scope.userId });
      if (scope.programme) query.andWhere('mapping.id = :programme', { programme: scope.programme });
    }
    if (status === 'pending') {
      query.andWhere('(memo.id IS NULL OR memo.status IN (:...pending))', { pending: [DefectMemoStatus.OPEN, DefectMemoStatus.RECTIFIED_SUBMITTED] });
    } else if (status) query.andWhere('memo.status = :status', { status });
    if (college) query.andWhere('college.collegeName = :college', { college });
    if (course) query.andWhere('course.courseName = :course', { course });
    if (search.trim()) {
      query.andWhere('(LOCATE(:term, LOWER(memo.memoNumber)) > 0 OR ' +
        'LOCATE(:term, LOWER(application.applicationNumber)) > 0 OR LOCATE(:term, LOWER(profile.fullName)) > 0)',
        { term: search.trim().toLowerCase() });
    }
    const count = await query.clone().select('COUNT(*)', 'total').getRawOne<{ total: string }>();
    const rows = await query.select('memo.id', 'memoId')
      .addSelect('application.id', 'applicationId')
      .addSelect('application.applicationNumber', 'applicationNumber')
      .addSelect('profile.fullName', 'name')
      .addSelect('college.collegeName', 'college')
      .addSelect('course.courseName', 'course')
      .addSelect('seat.id', 'allotmentId')
      .addSelect('seat.status', 'allotmentStatus')
      .addSelect('seat.reconsiderationRequestedAt', 'requestedAt')
      .addSelect('seat.verificationRemarks', 'verificationRemarks')
      .orderBy(reconsideration ? 'seat.reconsiderationRequestedAt' : 'memo.issuedAt', 'DESC')
      .addOrderBy('memo.id', 'DESC').addOrderBy('seat.id', 'DESC')
      .offset((page - 1) * pageSize).limit(pageSize).getRawMany<MemoRow>();

    const ids = rows.flatMap(row => row.memoId ? [row.memoId] : []);
    const memos = ids.length ? await this.database.manager.find(DefectMemo, {
      where: { id: In(ids) }, relations: { items: true },
      select: { id: true, memoNumber: true, dueDate: true, status: true, overallRemarks: true,
        snapshotData: true, issuedAt: true, items: { id: true, documentType: true, defectCategory: true,
          staffNote: true, applicantNote: true, reviewNote: true, itemStatus: true, resolutionFileId: true } },
    }) : [];
    const items = rows.map(row => {
      const memo = memos.find(item => item.id === row.memoId);
      if (!memo) return { ...row, memo: null };
      const claim = memo.snapshotData?.claim as AdmissionClaim | undefined;
      const requested = !!row.requestedAt && row.allotmentStatus === AllotmentStatus.REJECTED_VERIFICATION;
      const cleared = memo.status === DefectMemoStatus.VERIFIED_CLEARED;
      const removed = cleared && !!claim && memo.items.length === 1 && memo.items[0].itemStatus === DefectItemStatus.REJECTED;
      return { ...row, memo: {
        id: memo.id, memoNumber: memo.memoNumber, status: memo.status, issuedAt: memo.issuedAt,
        dueDate: memo.dueDate, overallRemarks: memo.overallRemarks, claim, removed,
        canReopen: requested && (memo.status === DefectMemoStatus.EXPIRED ||
          memo.status === DefectMemoStatus.ESCALATED_REJECTED || (removed && claim === AdmissionClaim.CATEGORY)),
        canRemove: requested && !cleared && memo.items.length === 1 && !!claim && Object.values(AdmissionClaim).includes(claim),
        items: memo.items.map(({ resolutionFileId, ...item }) => ({ ...item, hasReplacement: !!resolutionFileId })),
      } };
    });
    return { items, page, pageSize, total: Number(count?.total ?? 0) };
  }

  async replacement(memoId: string, itemId: string) {
    const item = await this.database.manager.findOne(DefectMemoItem, {
      where: { id: itemId, defectMemoId: memoId }, relations: { resolutionFile: true },
    });
    const file = item?.resolutionFile;
    if (!file || file.category !== FileCategory.CORRECTION ||
        !['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'].includes(file.fileType)) {
      throw new NotFoundException('Replacement file unavailable');
    }
    const root = resolve(this.config.get<string>('UPLOAD_PATH', './uploads'));
    const path = resolve(root, file.fileName);
    if (!path.startsWith(resolve(root, FileCategory.CORRECTION) + sep)) throw new NotFoundException();
    const content = await readFile(path).catch(() => { throw new NotFoundException('Replacement file unavailable'); });
    return new StreamableFile(content, { type: file.fileType });
  }
}
