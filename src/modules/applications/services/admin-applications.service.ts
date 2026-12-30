import { ConfigService } from '@nestjs/config';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { ApplicationPayment, ApplicationPaymentStatus } from '../entities/application-payment.entity';
import { CorrectionRequest } from '@/modules/correction/entities/correction-request.entity';
import { OptionChangeRequest } from '@/modules/correction/entities/option-correction-request.entity';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Brackets, DataSource } from 'typeorm';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { Application } from '../entities/application.entity';
import { ApplicationStatus } from '../enum/application-status.enum';
import { ApplicationType } from '../enum/application-type.enum';
import { loadApplicationDocuments } from './application-checklist';

@Injectable()
export class AdminApplicationsService {
  constructor(
    private readonly database: DataSource,
    private readonly config: ConfigService,
  ) {}

  private undergraduateApplications() {
    return this.database
      .getRepository(Application)
      .createQueryBuilder('application')
      .leftJoin('application.applicantProfile', 'profile')
      .leftJoin('application.user', 'account')
      .select([
        'application.id',
        'application.applicationNumber',
        'application.status',
        'application.createdAt',
        'application.isApplicationFeePaid',
        'application.submittedAt',
        'profile.id',
        'profile.fullName',
        'profile.email',
        'account.id',
        'account.name',
        'account.email',
      ])
      .where('application.applicationType IN (:...types)', {
        types: [String(ApplicationType.UG), 'UG'],
      });
  }

  private summary(application: Application) {
    return {
      id: application.id,
      applicationNumber: application.applicationNumber,
      name: application.applicantProfile?.fullName || application.user?.name,
      email: application.applicantProfile?.email || application.user?.email,
      status: ApplicationStatus[application.status] ?? 'UNKNOWN',
    };
  }

  async list(page: number, search = '') {
    const pageSize = 10;
    if (
      !Number.isSafeInteger(page * pageSize) ||
      page < 1 ||
      typeof search !== 'string'
    ) {
      throw new BadRequestException('Invalid page or search');
    }
    const query = this.undergraduateApplications();
    const term = search.trim();
    if (term) {
      const statusTerm = term.toUpperCase().replace(/\s+/g, '_');
      const statuses = Object.entries(ApplicationStatus)
        .filter(
          ([name, value]) =>
            typeof value === 'number' && name.includes(statusTerm),
        )
        .flatMap(([name, value]) => [name, String(value)]);
      query.andWhere(
        new Brackets((filter) => {
          filter
            .where('LOCATE(:term, LOWER(application.applicationNumber)) > 0')
            .orWhere('LOCATE(:term, LOWER(profile.fullName)) > 0')
            .orWhere('LOCATE(:term, LOWER(account.name)) > 0')
            .orWhere('LOCATE(:term, LOWER(profile.email)) > 0')
            .orWhere('LOCATE(:term, LOWER(account.email)) > 0');
          if (statuses.length)
            filter.orWhere('application.status IN (:...statuses)', {
              statuses,
            });
        }),
        { term: term.toLowerCase() },
      );
    }

    const [applications, total] = await query
      .orderBy('application.createdAt', 'DESC')
      .addOrderBy('application.id', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return {
      items: applications.map((application) => this.summary(application)),
      total,
      pageSize,
    };
  }

  private async loadProfile(id: string) {
    const application = await this.undergraduateApplications()
      .andWhere('application.id = :id', { id })
      .getOne();
    if (!application) throw new NotFoundException('UG application not found');

    const { profile, academic, category, uploads, documents } =
      await loadApplicationDocuments(this.database.manager, id);
    const options = await this.database.manager.find(ApplicantOption, {
      where: { applicationId: id, isActive: true },
      relations: {
        collegeCourse: { course: true, college: true },
        applicantIndex: true,
      },
      order: { priorityNumber: 'ASC' },
    });
    const details = {
      ...this.summary(application),
      mobileNumber: profile?.mobileNumber,
      category,
      submittedAt: application.submittedAt,
      isApplicationFeePaid: application.isApplicationFeePaid,
      uploads,
      academic: academic && {
        board: academic.educationBoard?.name,
        stream: academic.academicStream?.streamName,
        registerNumber: academic.registerNumber,
        total: academic.totalObtainedMark,
        maximum: academic.totalMaxMark,
        subjects: academic.subjectMarks.map((mark) => ({
          sectionSubjectId: mark.sectionSubjectId,
          name: mark.sectionSubject.subject.subjectName,
          sectionName: mark.sectionSubject.boardSection.section.sectionName,
          sectionOrder: mark.sectionSubject.boardSection.displayOrder,
          includeInQualifyingTotal: mark.sectionSubject.includeInQualifyingTotal,
          obtained: mark.obtainedMarks,
          maximum: mark.maxMarks,
        })),
      },
      options: options.map((option) => ({
        priority: option.priorityNumber,
        course: option.collegeCourse.course.courseName,
        college: option.collegeCourse.college.collegeName,
        index: option.applicantIndex?.totalIndex,
      })),
    };
    return { details, profile, documents };
  }

  async details(id: string) {
    const { details } = await this.loadProfile(id);
    const corrections = await this.database.manager.find(CorrectionRequest, {
      where: { applicationId: id },
      select: {
        id: true,
        ticketNumber: true,
        category: true,
        subject: true,
        status: true,
      },
      order: { lastActivityAt: 'DESC' },
    });
    const optionRequests = await this.database.manager.find(
      OptionChangeRequest,
      {
        where: { applicationId: id },
        select: {
          id: true,
          ticketNumber: true,
          status: true,
          reasonForChange: true,
          adminRejectionReason: true,
        },
        order: { createdAt: 'DESC' },
      },
    );
    return { ...details, corrections, optionRequests };
  }

  async sectionProfile(id: string, viewPayments: boolean, viewDocuments: boolean) {
    const { details, profile, documents } = await this.loadProfile(id);
    const payment = viewPayments && details.isApplicationFeePaid
      ? await this.database.manager.findOne(ApplicationPayment, {
          where: { applicationId: id, status: ApplicationPaymentStatus.PAID },
          order: { paidAt: 'DESC' },
        })
      : null;

    const loadImage = async (type: DocumentType) => {
      if (!viewDocuments) return null;
      const file = documents.find(document => document.documentType === type)?.mediaFile;
      if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.fileType)) return null;
      const root = resolve(this.config.get<string>('UPLOAD_PATH', './uploads'));
      const path = resolve(root, file.fileName);
      if (!path.startsWith(root + sep)) return null;
      try {
        const contents = await readFile(path);
        return 'data:' + file.fileType + ';base64,' + contents.toString('base64');
      } catch {
        return null;
      }
    };
    const [photo, signature] = await Promise.all([
      loadImage(DocumentType.PHOTO), loadImage(DocumentType.SIGNATURE),
    ]);
    return {
      id: details.id,
      applicationNumber: details.applicationNumber,
      name: details.name,
      email: details.email,
      status: details.status,
      mobileNumber: details.mobileNumber,
      submittedAt: details.submittedAt,
      category: details.category,
      academic: details.academic,
      options: details.options,
      dateOfBirth: profile?.dateOfBirth,
      gender: profile?.gender,
      guardianName: profile?.guardianName,
      landPhone: profile?.landPhone,
      houseName: profile?.houseName,
      street: profile?.street,
      place: profile?.place,
      postOffice: profile?.postOffice,
      pincode: profile?.pincode,
      taluk: profile?.taluk,
      nationality: profile ? String(profile.nationality) : undefined,
      isKeralite: profile?.isKeralite,
      address: profile && [
        profile.houseName, profile.street, profile.place, profile.postOffice,
        profile.taluk, profile.district?.districtName, profile.state?.stateName,
        profile.pincode,
      ].filter(Boolean).join(', '),
      photo,
      signature,
      ...(viewPayments && { isApplicationFeePaid: details.isApplicationFeePaid }),
      payment: payment && {
        category: payment.feeCategory,
        reference: payment.transactionId,
        paidAt: payment.paidAt,
        amountPaise: payment.amountPaise,
      },
    };
  }
}
