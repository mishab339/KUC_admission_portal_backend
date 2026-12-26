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
  constructor(private readonly database: DataSource) {}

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
            .where('LOWER(application.applicationNumber) LIKE :term')
            .orWhere(
              "LOWER(COALESCE(NULLIF(profile.fullName, ''), account.name)) LIKE :term",
            )
            .orWhere(
              "LOWER(COALESCE(NULLIF(profile.email, ''), account.email)) LIKE :term",
            );
          if (statuses.length)
            filter.orWhere('application.status IN (:...statuses)', {
              statuses,
            });
        }),
        { term: '%' + term.toLowerCase() + '%' },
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

  async details(id: string) {
    const application = await this.undergraduateApplications()
      .andWhere('application.id = :id', { id })
      .getOne();
    if (!application) throw new NotFoundException('UG application not found');

    const { profile, academic, category, uploads } =
      await loadApplicationDocuments(this.database.manager, id);
    const options = await this.database.manager.find(ApplicantOption, {
      where: { applicationId: id, isActive: true },
      relations: {
        collegeCourse: { course: true, college: true },
        applicantIndex: true,
      },
      order: { priorityNumber: 'ASC' },
    });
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
    return {
      ...this.summary(application),
      corrections,
      optionRequests,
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
          name: mark.sectionSubject.subject.subjectName,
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
  }
}
