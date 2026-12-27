import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import PDFDocument from 'pdfkit';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { OptionChangeRequest } from '@/modules/correction/entities/option-correction-request.entity';
import { OptionRequestStatus } from '@/modules/correction/enums/option-correction-request.enum';
import { DocumentType } from '@/modules/files/enums/file-category.enum';
import { Application } from '../entities/application.entity';
import {
  ApplicationPayment,
  ApplicationPaymentStatus,
} from '../entities/application-payment.entity';
import { ApplicationStatus } from '../enum/application-status.enum';
import { selectedApplicationCriteria } from './application-state';
import {
  admissionReminders,
  loadApplicationDocuments,
  requireCompleteDocuments,
} from './application-checklist';

@Injectable()
export class ApplicationPrintService {
  constructor(
    private readonly database: DataSource,
    private readonly config: ConfigService,
  ) {}

  private async load(
    userId: string,
    applicationId: string | undefined,
    printing: boolean,
  ) {
    return this.database.transaction(async (manager) => {
      const where = await selectedApplicationCriteria(
        manager,
        userId,
        applicationId,
      );
      const application = await manager.findOne(Application, {
        where,
        lock: { mode: 'pessimistic_read' },
      });
      if (!application) throw new NotFoundException('Application not found');
      const id = application.id;
      const canPrint =
        !!application.submittedAt &&
        application.isLocked &&
        application.isApplicationFeePaid &&
        [
          ApplicationStatus.SUBMITTED,
          ApplicationStatus.MANAGEMENT_SUBMITTED,
          ApplicationStatus.VERIFIED,
          ApplicationStatus.ALLOTTED,
          ApplicationStatus.ADMITTED,
          ApplicationStatus.LOCKED,
        ].includes(application.status) &&
        !(await manager.existsBy(OptionChangeRequest, {
          applicationId: id,
          status: OptionRequestStatus.UNLOCKED_FOR_EDIT,
        }));
      if (printing && !canPrint)
        throw new ConflictException(
          'Print the completed application after payment, submission and locking any option edits',
        );
      const records = await loadApplicationDocuments(manager, id);
      const options = printing
        ? await manager.find(ApplicantOption, {
            where: { applicationId: id, isActive: true },
            relations: { collegeCourse: { college: true, course: true } },
            order: { priorityNumber: 'ASC' },
          })
        : [];
      const payment = printing
        ? await manager.findOne(ApplicationPayment, {
            where: { applicationId: id, status: ApplicationPaymentStatus.PAID },
            order: { paidAt: 'DESC' },
          })
        : null;
      return { application, records, canPrint, options, payment };
    });
  }

  async checklist(userId: string, applicationId?: string) {
    const { application, records, canPrint } = await this.load(
      userId,
      applicationId,
      false,
    );
    const complete = !!(
      records.profile &&
      records.category &&
      records.academic?.educationBoard &&
      records.academic.subjectMarks.length &&
      records.uploads.every((item) => item.ready)
    );
    return {
      applicationNumber: application.applicationNumber,
      canPrint: canPrint && complete,
      uploads: records.uploads,
      checklist: records.checklist,
      reminders: admissionReminders,
      provisional: !complete,
    };
  }

  private async image(fileName: string) {
    const root = resolve(this.config.get<string>('UPLOAD_PATH', './uploads'));
    const path = resolve(root, fileName);
    if (!path.startsWith(root + sep))
      throw new ConflictException('Invalid application image');
    try {
      return await readFile(path);
    } catch {
      throw new ConflictException('The photograph or signature is unavailable');
    }
  }

  async print(userId: string, applicationId?: string) {
    const { application, records, options, payment } = await this.load(
      userId,
      applicationId,
      true,
    );
    requireCompleteDocuments(records);
    const managementOnly = application.status === ApplicationStatus.MANAGEMENT_SUBMITTED;
    if (!managementOnly && !options.length)
      throw new ConflictException('No active preferences found');
    const { profile, academic, reservation, documents, checklist, category } =
      records;
    const photo = await this.image(
      documents.find((item) => item.documentType === DocumentType.PHOTO)!
        .mediaFile.fileName,
    );
    const signature = await this.image(
      documents.find((item) => item.documentType === DocumentType.SIGNATURE)!
        .mediaFile.fileName,
    );
    const pdf = new PDFDocument({
      size: 'A4',
      margin: 42,
      bufferPages: true,
      info: { Title: 'UG application ' + application.applicationNumber },
    });
    const chunks: Buffer[] = [];
    const result = new Promise<Buffer>((resolve, reject) => {
      pdf.on('data', (chunk) => chunks.push(chunk));
      pdf.on('end', () => resolve(Buffer.concat(chunks)));
      pdf.on('error', reject);
    });
    const navy = '#15324A',
      teal = '#006B65';
    function page(title: string) {
      pdf
        .fillColor(teal)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('KANNUR UNIVERSITY     /     UNDERGRADUATE ADMISSIONS', 42, 40);
      pdf.fillColor(navy).fontSize(19).text(title, 42, 59);
      pdf
        .fontSize(10)
        .text('Application   ' + application.applicationNumber, 42, 86);
      pdf.y = 112;
    }
    function space(height: number) {
      if (pdf.y + height > 778) {
        pdf.addPage();
        page('Application continued');
      }
    }
    function heading(title: string) {
      space(56);
      pdf.rect(42, pdf.y, 511, 21).fill('#E7F3F1');
      pdf
        .fillColor(teal)
        .font('Helvetica-Bold')
        .fontSize(10)
        .text(title, 49, pdf.y + 5);
      pdf.y += 10;
    }
    function row(label: string, value: unknown, width = 511) {
      const text =
        String(value ?? '-')
          .replace(/\s+/g, ' ')
          .trim() || '-';
      pdf.font('Helvetica').fontSize(10);
      const height =
        Math.max(
          pdf.heightOfString(text, { width: width - 148 }),
          pdf.heightOfString(label, { width: 133 }),
        ) + 6;
      space(height);
      const y = pdf.y;
      pdf
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#426074')
        .text(label, 48, y, { width: 133 });
      pdf.fillColor(navy).text(text, 186, y, { width: width - 148 });
      pdf.y = y + height;
    }
    const date = (value: Date | string) =>
      new Date(value).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' });
    page('Completed application');
    heading('01    Applicant');
    const start = pdf.y;
    try {
      pdf.image(photo, 463, start, { fit: [85, 100], align: 'center' });
      pdf.image(signature, 453, start + 106, {
        fit: [100, 36],
        align: 'center',
      });
    } catch {
      throw new ConflictException('Invalid photograph or signature');
    }
    pdf.y = start;
    row('Name', profile.fullName, 400);
    row('Date of birth', date(profile.dateOfBirth), 400);
    row('Gender', profile.gender, 400);
    row('Guardian', profile.guardianName, 400);
    row('Mobile', profile.mobileNumber, 400);
    row('Email', profile.email, 400);
    row('Nationality', profile.nationality, 400);
    row('Kerala native', profile.isKeralite ? 'Yes' : 'No', 400);
    pdf.y = Math.max(start + 150, pdf.y);
    row(
      'Address',
      [
        profile.houseName,
        profile.street,
        profile.place,
        profile.postOffice,
        profile.taluk,
        profile.district?.districtName,
        profile.state?.stateName,
        profile.pincode,
      ]
        .filter(Boolean)
        .join(', '),
    );
    heading('02    Reservation and claims');
    row(
      'Religion / community',
      [reservation.religion?.name, reservation.caste?.name]
        .filter(Boolean)
        .join(' / '),
    );
    row('Eligible category', category);
    row('Creamy layer', reservation.creamyLayerCategory);
    row(
      'Additional claims',
      [
        reservation.isEws && 'EWS',
        reservation.isPwbd && 'PwBD',
        reservation.isOec && 'OEC',
        reservation.isEligibleForCommunityReservation &&
          'Community reservation',
        reservation.hasNcc && 'NCC ' + (reservation.nccCertificateType ?? ''),
        reservation.hasNss && 'NSS',
        reservation.hasSpc && 'SPC',
        reservation.hasScouts && 'Scouts and Guides',
        reservation.hasRajyamudraOrNanmamudra && 'Rajyamudra / Nanmamudra',
        reservation.isExServiceDependent && 'Ex-service dependent',
        reservation.isSportsQuota && 'Sports ' + (reservation.sportsItem ?? ''),
        reservation.nominee?.name || ((reservation.nomineeTypeId || reservation.legacyNomineeTypeId != null) && 'Nomination (review required)'),
      ]
        .filter(Boolean)
        .join(', ') || 'None',
    );
    heading('03    Qualifying examination');
    row(
      'Board / stream',
      academic.educationBoard.name +
        ' / ' +
        (academic.academicStream?.streamName ?? '-'),
    );
    row('Register number', academic.registerNumber);
    row(
      'Passed / attempts',
      academic.passingMonthYear +
        ' / ' +
        academic.numberOfAppearance +
        (academic.isSayExamination ? ' (SAY)' : ''),
    );
    row('Examination', academic.typeOfExamination);
    for (const mark of academic.subjectMarks.sort(
      (a, b) =>
        a.sectionSubject.boardSection.displayOrder -
          b.sectionSubject.boardSection.displayOrder ||
        a.sectionSubjectId - b.sectionSubjectId,
    )) {
      row(
        mark.sectionSubject.subject.subjectName,
        mark.obtainedMarks +
          ' / ' +
          mark.maxMarks +
          (mark.sectionSubject.includeInQualifyingTotal
            ? ''
            : ' (excluded from total)'),
      );
    }
    row(
      'Qualifying total',
      academic.totalObtainedMark +
        ' / ' +
        academic.totalMaxMark +
        '    (' +
        academic.percentage +
        '%)',
    );
    pdf.addPage();
    page('Preferences and submission');
    heading(managementOnly ? '04    Management quota only' : '04    Active preferences in priority order');
    if (managementOnly) row('College selection', 'Submit this printout to the college. This application is excluded from CAP.');
    for (const option of options)
      row(
        'Preference ' + option.priorityNumber,
        option.collegeCourse.course.courseName +
          '  /  ' +
          option.collegeCourse.college.collegeName,
      );
    space(195);
    heading('05    Registration');
    row('Submitted on', date(application.submittedAt!));
    row(
      'Registration fee',
      payment
        ? 'Paid  /  INR ' + (payment.amountPaise / 100).toFixed(2)
        : 'Paid',
    );
    row(
      'Transaction ID',
      payment?.transactionId || 'See separate payment receipt',
    );
    if (payment?.paidAt) row('Paid on', date(payment.paidAt));
    row('Printed on', date(new Date()));
    space(58);
    pdf
      .fontSize(10)
      .fillColor(navy)
      .text(
        'Applicant signature ________________________      Date __________________',
        48,
        pdf.y + 20,
      );
    if (pdf.y > 315) {
      pdf.addPage();
      page('College reporting checklist');
    } else {
      pdf.y += 25;
    }
    heading('Bring these documents to the college');
    for (const item of checklist) row('[    ]', item.label);
    heading('Reminders');
    for (const note of admissionReminders) row('Note', note);
    const pages = pdf.bufferedPageRange().count;
    for (let i = 0; i < pages; i++) {
      pdf.switchToPage(i);
      pdf
        .font('Helvetica')
        .fontSize(9)
        .fillColor('#426074')
        .text(
          application.applicationNumber +
            '     /     ' +
            (i + 1) +
            ' of ' +
            pages,
          42,
          786,
          { width: 511, align: 'right', lineBreak: false },
        );
    }
    pdf.end();
    return result;
  }
}
