import { isElectiveSection } from '@/modules/academics/services/elective-policy';
import { BadRequestException } from '@nestjs/common';
import type { ApplicantAcademic } from '@/modules/academics/entities/applicant-academic.entity';
import { BoardType, StreamType } from '@/modules/applicant/interfaces/student-evaluation.interface';

export function buildAcademicRuleInputs(academicRecord: ApplicantAcademic) {
  const commerceSubjectCodes = new Set<string>();
  const subjectMarks: Record<string, number> = Object.create(null);
  const additionalLanguageMarks: Record<string, number> = Object.create(null);
  const subjectMaxMarks: Record<string, number> = Object.create(null);
  const optionalSubject: string[] = [];
  const processedSubjectRoles = new Set<string>();
  const board = academicRecord.educationBoard?.code;
  const stream = academicRecord.academicStream?.code;

  if (!board || !stream) {
    throw new BadRequestException('Missing board or stream code');
  }

  const totalObtainedMark = academicRecord.totalObtainedMark;
  const totalMaxMark = academicRecord.totalMaxMark;

  if (
    !academicRecord.subjectMarks?.length ||
    !Number.isFinite(totalObtainedMark) ||
    !Number.isFinite(totalMaxMark) ||
    totalMaxMark <= 0 ||
    totalObtainedMark < 0 ||
    totalObtainedMark > totalMaxMark
  ) {
    throw new BadRequestException('Incomplete academic record');
  }

  for (const subjectMark of academicRecord.subjectMarks) {
    const sectionSubject = subjectMark.sectionSubject;
    if (
      board === BoardType.VHSE &&
      sectionSubject.boardSection.section.code === 'VOCATIONAL_PRACTICAL'
    ) {
      continue;
    }

    const canonicalSubjectCode =
      sectionSubject.subject.equivalentCode ??
      sectionSubject.subject.subjectCode;
    if (
      !canonicalSubjectCode ||
      !/^[A-Z][A-Z0-9_]{0,19}$/.test(canonicalSubjectCode)
    ) {
      throw new BadRequestException('Missing or invalid subject code');
    }

    if (sectionSubject.subject.groupCodes?.includes('COMMERCE')) {
      commerceSubjectCodes.add(canonicalSubjectCode);
    }

    if (
      !canonicalSubjectCode ||
      !Number.isFinite(subjectMark.maxMarks) ||
      subjectMark.maxMarks <= 0 ||
      !Number.isFinite(subjectMark.obtainedMarks) ||
      subjectMark.obtainedMarks < 0 ||
      subjectMark.obtainedMarks > subjectMark.maxMarks
    ) {
      throw new BadRequestException('Invalid mark for ' + canonicalSubjectCode);
    }

    const normalizedSubjectMark =
      (subjectMark.obtainedMarks * 200) / subjectMark.maxMarks;

    const subjectRoleKey =
      String(isElectiveSection(sectionSubject.boardSection.section.code)) +
      ':' +
      canonicalSubjectCode;

    if (
      processedSubjectRoles.has(subjectRoleKey) ||
      (canonicalSubjectCode in subjectMarks &&
        !sectionSubject.subject.isLanguage)
    ) {
      throw new BadRequestException(
        'Ambiguous subject mapping for ' + canonicalSubjectCode,
      );
    }

    processedSubjectRoles.add(subjectRoleKey);
    if (isElectiveSection(sectionSubject.boardSection.section.code)) {
      optionalSubject.push(canonicalSubjectCode);
    } else if (
      sectionSubject.subject.isLanguage &&
      canonicalSubjectCode !== 'ENG' &&
      (!sectionSubject.boardSection.section.code ||
        sectionSubject.boardSection.section.code === 'ADDITIONAL_LANGUAGE')
    ) {
      additionalLanguageMarks[canonicalSubjectCode] = normalizedSubjectMark;
    }
    if (
      !(canonicalSubjectCode in subjectMarks) ||
      !isElectiveSection(sectionSubject.boardSection.section.code)
    ) {
      subjectMarks[canonicalSubjectCode] = normalizedSubjectMark;
    }

    subjectMaxMarks[canonicalSubjectCode] = 200;
  }

  const subjectsStudied = Object.keys(subjectMarks);

  return {
    board:board as BoardType,
    hasCostumeDesignSpecialization:
      board === BoardType.VHSE &&
      academicRecord.subjectMarks.some(
        ({ sectionSubject }) =>
          sectionSubject.boardSection.section.code === 'VOCATIONAL_THEORY' &&
          sectionSubject.includeInQualifyingTotal !== false &&
          sectionSubject.subject.groupCodes?.includes('COSTUME_DESIGN'),
      ),
    stream:stream as StreamType,
    subjectMarks,
    subjectMaxMarks,
    additionalLanguageMarks,
    optionalSubject,
    subjectsStudied,
    commerceSubjectCount: subjectsStudied.filter((canonicalSubjectCode) =>
      commerceSubjectCodes.has(canonicalSubjectCode),
    ).length,
    totalMarksObtained: (totalObtainedMark * 1200) / totalMaxMark,
    totalMaxMarks: 1200,
    aggregatePercent: (totalObtainedMark * 100) / totalMaxMark,
  };
}
