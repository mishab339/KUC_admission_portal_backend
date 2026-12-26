import { BadRequestException } from '@nestjs/common';
import { WindowType } from '@/modules/system-settings/enums/system-window.enum';
import type { SystemWindow } from '@/modules/system-settings/entities/system-windows.entity';
import type { UploadUgApplicantAcademicDto } from '../dto/upload-academic.dto';

function admissionMonth(date: Date) {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  return {
    year: Number(parts.find((part) => part.type === 'year')?.value),
    month: Number(parts.find((part) => part.type === 'month')?.value),
  };
}

export function isValidPassingMonth(
  passingMonthYear: string,
  now = new Date(),
) {
  const result = /^(0[1-9]|1[0-2])\/([1-9]\d{3})$/.exec(passingMonthYear);
  if (!result) return false;
  const current = admissionMonth(now);
  return (
    Number(result[2]) * 100 + Number(result[1]) <=
    current.year * 100 + current.month
  );
}

export function validateSayResult(
  marks: Pick<
    UploadUgApplicantAcademicDto,
    | 'isSayExamination'
    | 'hasPassedSay'
    | 'passingMonthYear'
    | 'numberOfAppearance'
  >,
  window: SystemWindow,
  now = new Date(),
) {
  if (!marks.isSayExamination) return;
  if (window.key !== WindowType.SUPPLEMENTARY_REGISTRATION)
    throw new BadRequestException(
      'Submit SAY marks during supplementary registration',
    );
  if (marks.hasPassedSay !== true)
    throw new BadRequestException('A passing SAY result is required');
  if (marks.numberOfAppearance < 2)
    throw new BadRequestException(
      'Include the SAY attempt in the number of appearances',
    );
  if (!isCurrentSayResult(marks.passingMonthYear, window, now))
    throw new BadRequestException(
      'Enter the current admission year SAY passing month in MM/YYYY format',
    );
}

export function isCurrentSayResult(
  passingMonthYear: string,
  window: SystemWindow,
  now = new Date(),
) {
  return (
    isValidPassingMonth(passingMonthYear, now) &&
    Number(passingMonthYear.slice(3)) === admissionMonth(window.startsAt).year
  );
}
