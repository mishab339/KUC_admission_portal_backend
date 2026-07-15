// src/applicant/interfaces/draft-payload.interface.ts
export interface IDraftPayload {
  personalDetails?: {
    houseName?: string;
    street?: string;
    place?: string;
    districtId?: number;
    stateId?: number;
    pinCode?: string;
    guardianName?: string;
  };
  academicDetails?: {
    boardName?: string;
    registerNumber?: string;
    totalMarks?: number;
    subjectMarks?: Array<{ subjectId: number; marks: number }>;
  };
  coursePreferences?: {
    selectedOptions?: Array<{ priority: number; collegeCourseId: number }>;
  };
}