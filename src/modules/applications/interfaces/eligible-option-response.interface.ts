// src/modules/admission/interfaces/eligible-options-response.interface.ts

export interface CourseLookupDto {
  courseId: number;
  courseCode: string;
  courseName: string;
  eligibilityDescription?: string;
}

export interface CollegeLookupDto {
  collegeId: number;
  collegeCode: string;
  collegeName: string;
}

export interface CollegeCourseMappingDto {
  collegeCourseId: number; // Primary key needed when saving option
  collegeId: number;
  courseId: number;
  totalSeats?: number;
}

export interface FlatEligibleOptionsResponse {
  eligibleCourses: CourseLookupDto[];
  offeredColleges: CollegeLookupDto[];
  collegeCourseMappings: CollegeCourseMappingDto[];
}