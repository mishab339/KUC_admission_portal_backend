export interface RankListGenerationJobData {
  collegeCourseId: string;
  triggeredBy: string | null;
}

export interface GeneralRankRow {
  applicationId: string;
  preferenceNo: number;
  indexTotal: string;
  subjectMark: string;
  englishMark: string;
  dob: string;
  studentName: string;
  reservationCategoryId: string;
  gender: string;
  pwdStatus: boolean;
  ewsStatus:boolean;
  keralite: number;
  rankGeneral: number;
}

export interface CategoryRankRow {
  applicationId: string;
  reservationCategoryId: string;
  preferenceNo: number;
  indexTotal: string;
  subjectMark: string;
  englishMark: string;
  dob: string;
  studentName: string;
  gender: string;
  categoryRank: number;
}