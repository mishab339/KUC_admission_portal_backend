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
  dob: string;
  board: BoardType;
  hasCostumeDesignSpecialization?: boolean;
  stream: StreamType;
  category: CategoryType;
  districtId: number | null;
  taluk: string | null;

  // Natively JSONLogic-friendly fields
  totalMarksObtained: number;
  totalMaxMarks: number;
  aggregatePercent: number; // (totalMarksObtained / totalMaxMarks) * 100
  relaxedAggregatePercent: number;
  numberOfAppearance: number;
  electiveCombinations?: ElectiveCombinationInputs[];
  selection?: ElectiveSelection;
  subjectsStudied: string[];
  subjectMarks: Record<string, number>;
  additionalLanguageMarks: Record<string, number>;
  commerceSubjectCount: number;
  isPwbd: boolean;
  certificates: {
    NCC_B: boolean;
    NCC_C: boolean;
    RajyamudraOrNanmamudra: boolean;
  };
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

export interface ElectiveSelection {
  selectedSubjectMarkIds: string[];
  excludedSubjectMarkIds: string[];
  electiveCodes: string[];
  qualifyingMaxMark: number;
  qualifyingObtainedMark: number;
  normalizedTotal: number;
  aggregatePercent: number;
}

export type ElectiveCombinationInputs = Pick<
  StudentEvaluationContext,
  | 'subjectMarks'
  | 'subjectMaxMarks'
  | 'subjectsStudied'
  | 'optionalSubject'
  | 'commerceSubjectCount'
  | 'additionalLanguageMarks'
  | 'totalMarksObtained'
  | 'totalMaxMarks'
  | 'aggregatePercent'
> & { selection: ElectiveSelection };
