import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { DocumentCryptoService } from '@/modules/official-documents/services/document-crypto.service';

export interface AllotmentMemoPdfPayload {
  memoNumber: string;
  issuedAt: string;
  statusWatermark?: string;
  applicationNumber: string;
  applicantName: string;
  dateOfBirth: string;
  roundNumber: number;
  roundType: string;
  collegeCode: string;
  collegeName: string;
  collegeAddress: string;
  courseCode: string;
  courseName: string;
  courseCategory: string;
  allottedQuota: string;
  preferenceNumber: number;
  reportingStartDate: string | null;
  reportingEndDate: string | null;
  collegeFee: string | null;
  documentHash: string;
}

export interface DefectMemoPdfPayload {
  memoNumber: string;
  issuedAt: string;
  dueDate: string;
  applicationNumber: string;
  applicantName: string;
  collegeName?: string | null;
  courseName?: string | null;
  issuedByStaffName: string;
  overallRemarks: string | null;
  items: Array<{
    documentType: string;
    defectCategory: string;
    staffNote: string;
  }>;
  documentHash: string;
}

export interface TransferCertificatePdfPayload {
  tcNumber: string;
  issuedAt: string;
  isDuplicate: boolean;
  statusWatermark?: string;
  applicationNumber: string;
  studentName: string;
  dateOfBirth: string;
  collegeCode: string;
  collegeName: string;
  courseCode: string;
  courseName: string;
  dateOfAdmission: string;
  dateOfLeaving: string;
  reason: string;
  duesCleared: boolean;
  issuedByStaffName: string;
  documentHash: string;
}

@Injectable()
export class PdfGeneratorService {
  constructor(private readonly cryptoService: DocumentCryptoService) {}

  async renderAllotmentMemo(payload: AllotmentMemoPdfPayload): Promise<Buffer> {
    const verifyUrl = this.cryptoService.buildVerificationUrl(
      payload.memoNumber,
      payload.documentHash,
    );
    const qrBuffer = await this.cryptoService.generateQrPngBuffer(verifyUrl);

    return this.buildPdf((doc) => {
      this.drawHeader(
        doc,
        'PROVISIONAL ALLOTMENT MEMO',
        `Memo No: ${payload.memoNumber}`,
        `Issued: ${payload.issuedAt}`,
      );

      if (payload.statusWatermark) {
        this.drawWatermark(doc, payload.statusWatermark);
      }

      this.drawSectionTitle(doc, 'Candidate & Allotment Details');
      this.drawKeyValueTable(doc, [
        ['Application Number', payload.applicationNumber],
        ['Candidate Name', payload.applicantName],
        ['Date of Birth', payload.dateOfBirth],
        [
          'Allotment Round',
          `Round ${payload.roundNumber} (${payload.roundType})`,
        ],
        ['Allotted College', `${payload.collegeName} (${payload.collegeCode})`],
        ['College Address', payload.collegeAddress],
        [
          'Allotted Course',
          `${payload.courseName} (${payload.courseCode}) - ${payload.courseCategory}`,
        ],
        ['Allotted Quota', payload.allottedQuota],
        ['Option Preference', `#${payload.preferenceNumber}`],
        [
          'Tuition / College Fee',
          payload.collegeFee
            ? `INR ${payload.collegeFee}`
            : 'As per University norms',
        ],
        [
          'Reporting Window',
          payload.reportingStartDate && payload.reportingEndDate
            ? `${payload.reportingStartDate} to ${payload.reportingEndDate}`
            : 'As notified by University',
        ],
      ]);

      this.drawSectionTitle(doc, 'Instructions for College Admission');
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor('#222222')
        .text(
          '1. Present this Allotment Memo along with original certificates (SSLC, Plus Two/Qualifying Marklist, TC, Conduct Certificate, Caste/Income/Nativity certificates if applicable) at the allotted college within the reporting window.\n' +
            '2. Admission is subject to physical verification of original documents by the College/Section Staff.\n' +
            '3. Failure to report and remit the prescribed fee within the stipulated window will result in forfeiture of the allotted seat.',
          { lineGap: 3 },
        );

      this.drawFooterWithQr(
        doc,
        qrBuffer,
        payload.memoNumber,
        payload.documentHash,
      );
    });
  }

  async renderDefectMemo(payload: DefectMemoPdfPayload): Promise<Buffer> {
    const verifyUrl = this.cryptoService.buildVerificationUrl(
      payload.memoNumber,
      payload.documentHash,
    );
    const qrBuffer = await this.cryptoService.generateQrPngBuffer(verifyUrl);

    return this.buildPdf((doc) => {
      this.drawHeader(
        doc,
        'DOCUMENT VERIFICATION DEFECT MEMO',
        `Memo No: ${payload.memoNumber}`,
        `Issued: ${payload.issuedAt}`,
      );

      this.drawSectionTitle(doc, 'Applicant & Verification Details');
      this.drawKeyValueTable(doc, [
        ['Application Number', payload.applicationNumber],
        ['Candidate Name', payload.applicantName],
        ...(payload.collegeName
          ? [['College', payload.collegeName] as [string, string]]
          : []),
        ...(payload.courseName
          ? [['Course', payload.courseName] as [string, string]]
          : []),
        ['Verified By (Section Staff)', payload.issuedByStaffName],
        ['Rectification Deadline', payload.dueDate],
        [
          'Overall Remarks',
          payload.overallRemarks || 'Please rectify the defects listed below.',
        ],
      ]);

      this.drawSectionTitle(doc, 'Identified Defects');
      payload.items.forEach((item, idx) => {
        doc
          .font('Helvetica-Bold')
          .fontSize(10)
          .fillColor('#111111')
          .text(`${idx + 1}. ${item.documentType} [${item.defectCategory}]`);
        doc
          .font('Helvetica')
          .fontSize(9.5)
          .fillColor('#333333')
          .text(`   Note: ${item.staffNote}`, { lineGap: 2 });
        doc.moveDown(0.4);
      });

      doc.moveDown(0.5);
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor('#991b1b')
        .text(
          `IMPORTANT: Upload rectified documents through the portal before ${payload.dueDate}. Failure to rectify within the deadline may lead to rejection of verification.`,
        );

      this.drawFooterWithQr(
        doc,
        qrBuffer,
        payload.memoNumber,
        payload.documentHash,
      );
    });
  }

  async renderCourseConductCertificate(payload: {
    certificateNumber: string;
    issuedAt: string;
    documentHash: string;
    applicationNumber: string;
    studentName: string;
    collegeName: string;
    courseName: string;
    dateOfAdmission: string;
    dateOfLeaving: string;
    conductAndCharacter: string;
  }) {
    const verificationUrl = this.cryptoService.buildVerificationUrl(
      payload.certificateNumber,
      payload.documentHash,
    );
    const qrBuffer =
      await this.cryptoService.generateQrPngBuffer(verificationUrl);
    return this.buildPdf((doc) => {
      this.drawHeader(
        doc,
        'COURSE AND CONDUCT CERTIFICATE',
        'CC No: ' + payload.certificateNumber,
        'Issued: ' + payload.issuedAt,
      );
      this.drawSectionTitle(doc, 'Course, period of study and conduct');
      this.drawKeyValueTable(doc, [
        ['Application / Reg. No.', payload.applicationNumber],
        ['Name of Student', payload.studentName],
        ['Institution', payload.collegeName],
        ['Course / Programme', payload.courseName],
        ['Date of Admission', payload.dateOfAdmission],
        ['Date of Leaving', payload.dateOfLeaving],
        ['Conduct & Character', payload.conductAndCharacter],
        ['Authorized By', 'Principal / Authorized Signatory'],
      ]);
      this.drawFooterWithQr(
        doc,
        qrBuffer,
        payload.certificateNumber,
        payload.documentHash,
      );
    });
  }

  async renderTransferCertificate(
    payload: TransferCertificatePdfPayload,
  ): Promise<Buffer> {
    const verifyUrl = this.cryptoService.buildVerificationUrl(
      payload.tcNumber,
      payload.documentHash,
    );
    const qrBuffer = await this.cryptoService.generateQrPngBuffer(verifyUrl);

    return this.buildPdf((doc) => {
      this.drawHeader(
        doc,
        payload.isDuplicate
          ? 'TRANSFER CERTIFICATE (DUPLICATE)'
          : 'TRANSFER CERTIFICATE',
        `TC No: ${payload.tcNumber}`,
        `Issued: ${payload.issuedAt}`,
      );

      if (payload.statusWatermark) {
        this.drawWatermark(doc, payload.statusWatermark);
      } else if (payload.isDuplicate) {
        this.drawWatermark(doc, 'DUPLICATE');
      }

      this.drawSectionTitle(doc, 'Student & Institutional Record');
      this.drawKeyValueTable(doc, [
        ['Transfer Certificate No.', payload.tcNumber],
        ['Application / Reg. No.', payload.applicationNumber],
        ['Name of Student', payload.studentName],
        ['Date of Birth', payload.dateOfBirth],
        ['Institution', `${payload.collegeName} (${payload.collegeCode})`],
        ['Course / Programme', `${payload.courseName} (${payload.courseCode})`],
        ['Date of Admission', payload.dateOfAdmission],
        ['Date of Leaving', payload.dateOfLeaving],
        ['Reason for Leaving', payload.reason],
        [
          'Fee & Library Dues Cleared',
          payload.duesCleared ? 'YES (No Dues)' : 'PENDING',
        ],
        ['Authorized By', payload.issuedByStaffName],
      ]);

      this.drawFooterWithQr(
        doc,
        qrBuffer,
        payload.tcNumber,
        payload.documentHash,
      );
    });
  }

  private buildPdf(drawFn: (doc: PDFKit.PDFDocument) => void): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 45 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      drawFn(doc);
      doc.end();
    });
  }

  private drawHeader(
    doc: PDFKit.PDFDocument,
    title: string,
    serialLine: string,
    dateLine: string,
  ): void {
    doc
      .font('Helvetica-Bold')
      .fontSize(15)
      .fillColor('#0f172a')
      .text('CENTRALIZED ADMISSION PORTAL', { align: 'center' });
    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor('#1e3a8a')
      .text(title, { align: 'center' });
    doc.moveDown(0.5);
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#475569')
      .text(`${serialLine}   |   ${dateLine}`, { align: 'center' });
    doc
      .moveTo(45, doc.y + 8)
      .lineTo(550, doc.y + 8)
      .strokeColor('#cbd5e1')
      .stroke();
    doc.moveDown(1.2);
  }

  private drawSectionTitle(doc: PDFKit.PDFDocument, title: string): void {
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text(title);
    doc.moveDown(0.4);
  }

  private drawKeyValueTable(
    doc: PDFKit.PDFDocument,
    rows: Array<[string, string]>,
  ): void {
    const startX = 45;
    const labelWidth = 175;
    const valueWidth = 325;

    for (const [label, value] of rows) {
      const y = doc.y;
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor('#334155')
        .text(label, startX, y, { width: labelWidth });
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor('#0f172a')
        .text(value || '-', startX + labelWidth + 5, y, { width: valueWidth });
      doc.moveDown(0.35);
    }
    doc.moveDown(0.6);
  }

  private drawWatermark(doc: PDFKit.PDFDocument, text: string): void {
    doc.save();
    doc
      .font('Helvetica-Bold')
      .fontSize(54)
      .fillColor('#dc2626')
      .opacity(0.18)
      .rotate(-35, { origin: [300, 420] })
      .text(text, 100, 390, { align: 'center' });
    doc.restore();
    doc.opacity(1);
  }

  private drawFooterWithQr(
    doc: PDFKit.PDFDocument,
    qrBuffer: Buffer,
    serialNumber: string,
    documentHash: string,
  ): void {
    const footerY = Math.max(doc.y + 20, 670);
    doc
      .moveTo(45, footerY)
      .lineTo(550, footerY)
      .strokeColor('#cbd5e1')
      .stroke();

    doc.image(qrBuffer, 45, footerY + 10, { width: 80, height: 80 });
    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#334155')
      .text('Digitally Verifiable Document', 140, footerY + 18);
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#64748b')
      .text(
        `Serial: ${serialNumber}\nSHA-256: ${documentHash}\nScan QR code to verify authenticity online.`,
        140,
        footerY + 32,
        { lineGap: 2 },
      );
  }
}
