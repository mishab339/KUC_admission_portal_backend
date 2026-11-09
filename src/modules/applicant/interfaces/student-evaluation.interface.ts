export interface SubjectMark {
  subjectName: string;
  marksObtained: number;
  maxMarks: number;
}

export enum BoardType {
  KERALA_HSE = 'KERALA_HSE',
  VHSE = 'VHSE',
  CBSE = 'CBSE',
  CISCE = 'CISCE',
}

export enum StreamType {
  SCIENCE = 'SCIENCE',
  COMMERCE = 'COMMERCE',
  HUMANITIES = 'HUMANITIES',
}

export enum CategoryType {
  GENERAL = 'GENERAL',
  SEBC = 'SEBC',
  SC = 'SC',
  ST = 'ST',
  PWBD = 'PWBD',
}

export enum NccCertificateType {
  A = 'A',
  B = 'B',
  C = 'C',
}

// src/modules/academic/interfaces/student-evaluation-context.interface.ts
export interface StudentEvaluationContext {
  applicationId: string;
  dob:string;
  board: BoardType;
  stream: StreamType;
  category: CategoryType;
  districtId: number | null;
  taluk: string | null;

  // Natively JSONLogic-friendly fields
  totalMarksObtained: number;
  totalMaxMarks: number;
  aggregatePercent: number; // (totalMarksObtained / totalMaxMarks) * 100
  numberOfAppearance: number;
  subjectsStudied: string[];
  subjectMarks: Record<string, number>;
  subjectMaxMarks: Record<string, number>;
  optionalSubject: string[] | null;

  // Boolean Flags
  hasNss: boolean;
  hasNcc: boolean;
  nccCertType: NccCertificateType | null;
  hasSpc: boolean;
  hasScouts: boolean;
  isExServiceDependent: boolean;
  // nssOrNccOrSpc: boolean;
  prefPrivate: boolean;
}
