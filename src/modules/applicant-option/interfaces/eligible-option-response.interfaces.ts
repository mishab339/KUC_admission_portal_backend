// src/modules/admission/interfaces/flat-eligible-options-response.interface.ts

import { CourseCategory } from "../../colleges/enums/course-category.enum";

export interface CourseLookupDto {
  courseId: string; // UUID
  courseCode: string;
  courseName: string;
  eligibilityDescription?: string;
}

export interface CollegeLookupDto {
  collegeId: string; // UUID
  collegeCode: string;
  collegeName: string;
}

export interface CollegeCourseMappingDto {
  collegeCourseId: string; // UUID Primary Key
  collegeId: string; // UUID
  courseId: string; // UUID
  category:CourseCategory;
  totalSeats?: number;
}

export interface FlatEligibleOptionsResponse {
  eligibleCourses: CourseLookupDto[];
  offeredColleges: CollegeLookupDto[];
  collegeCourseMappings: CollegeCourseMappingDto[];
}