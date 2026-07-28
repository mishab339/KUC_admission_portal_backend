// export interface SubjectMark {
//   subjectName: string;
//   marksObtained: number;
//   maxMarks: number;
// }

// export class StudentAcademicProfileDto {
//   studentId!: string;
//   board!: 'KERALA_HSE' | 'VHSE' | 'CBSE' | 'CISCE';
//   stream!: 'SCIENCE' | 'COMMERCE' | 'HUMANITIES';
//   category!: 'GENERAL' | 'SEBC' | 'SC' | 'ST' | 'PWBD';
//   district!: string;
//   totalMarksObtained!: number;
//   totalMaxMarks!: number;
//   subjects!: SubjectMark[];
//   nssOrNccOrSpc!: boolean;
//   nccCertType?: 'B' | 'C';
//   districtBonus!: boolean; // +10 if applying to same district college
//   exServicemanDependent!: boolean;
//   yearAttempts!: number;
// }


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

export interface StudentAcademicProfileDto {
//   studentId: string;
  applicationId: string;
  board: BoardType;
  stream: StreamType;
  category: CategoryType;
  district: string;
  totalMarksObtained: number;
  totalMaxMarks: number;
  yearAttempts: number;
  subjects: SubjectMark[];
  
  // Boolean Multi-select Weightage Flags
  hasNss: boolean;
  hasNcc: boolean;
  nccCertType?: NccCertificateType | null;
  hasSpc: boolean;
  hasScouts: boolean;
  isExServiceDependent: boolean;
  
  // Combined helper flag for simple rule checks
  nssOrNccOrSpc: boolean; 

  // Miscellaneous
  prefPrivate: boolean; 
}