// import { Injectable, OnModuleInit } from '@nestjs/common';
// import { InjectRepository } from '@nestjs/typeorm';
// import { Repository } from 'typeorm';
// import { CourseEntity } from '@/modules/rules/services/course.entity';
// import { CollegeCourseEntity } from '@/modules/rules/services/college-course.entity';
// import { ApplicantEligibilityCheckDto } from '@/modules/rules/services/applicant.dto';
// import { CourseEligibilityService } from '@/modules/rules/services/course-eligibility.service';

// export interface EligibleOption {
//   college_course_id: number;
//   college_id: string;
//   college_name: string;
//   district: string;
//   college_type: string;
//   course_id: string;
//   course_name: string;
//   faculty: string;
//   seat_intake: number;
// }

// @Injectable()
// export class StudentPortalService implements OnModuleInit {
//   // In-memory cache for mapping (Can also be replaced with Redis)
//   private cachedCollegeCourses: CollegeCourseEntity[] = [];
//   private cachedCoursesMap: Map<string, CourseEntity> = new Map();

//   constructor(
//     @InjectRepository(CourseEntity)
//     private readonly courseRepository: Repository<CourseEntity>,

//     @InjectRepository(CollegeCourseEntity)
//     private readonly collegeCourseRepository: Repository<CollegeCourseEntity>,

//     private readonly eligibilityService: CourseEligibilityService,
//   ) {}

//   // Hydrate cache on startup
//   async onModuleInit() {
//     await this.refreshCache();
//   }

//   /**
//    * Refreshes the cache from DB. Call this whenever administrative 
//    * updates occur on colleges or courses.
//    */
//   async refreshCache() {
//     const courses = await this.courseRepository.find();
//     this.cachedCoursesMap = new Map(courses.map((c) => [c.course_id, c]));

//     this.cachedCollegeCourses = await this.collegeCourseRepository.find({
//       relations: ['college', 'course'],
//     });
//   }

//   /**
//    * 1. Evaluates student against cached course rules.
//    * 2. Returns only eligible College-Course options.
//    */
//   async getEligibleOptionsForStudent(
//     applicant: ApplicantEligibilityCheckDto,
//     filters?: { college_id?: string; course_id?: string },
//   ): Promise<{
//     options: EligibleOption[];
//     available_colleges: { id: string; name: string }[];
//     available_courses: { id: string; name: string }[];
//   }> {
//     // Step 1: Filter eligible course IDs in memory (Zero DB calls)
//     const eligibleCourseIds = new Set<string>();

//     for (const [courseId, course] of this.cachedCoursesMap.entries()) {
//       const isEligible = this.eligibilityService.isApplicantEligible(
//         applicant,
//         course.rules_config.eligibility,
//       );
//       if (isEligible) {
//         eligibleCourseIds.add(courseId);
//       }
//     }

//     // Step 2: Extract eligible options from cached mappings
//     let eligibleOptions: EligibleOption[] = this.cachedCollegeCourses
//       .filter((item) => eligibleCourseIds.has(item.course_id))
//       .map((item) => ({
//         college_course_id: item.id,
//         college_id: item.college.college_id,
//         college_name: item.college.college_name,
//         district: item.college.district,
//         college_type: item.college.college_type,
//         course_id: item.course.course_id,
//         course_name: item.course.course_name,
//         faculty: item.course.faculty,
//         seat_intake: item.seat_intake,
//       }));

//     // Step 3: Extract unique dropdown options for the frontend controls
//     const availableColleges = Array.from(
//       new Map(eligibleOptions.map((o) => [o.college_id, { id: o.college_id, name: o.college_name }])).values(),
//     );

//     const availableCourses = Array.from(
//       new Map(eligibleOptions.map((o) => [o.course_id, { id: o.course_id, name: o.course_name }])).values(),
//     );

//     // Step 4: Apply dynamic UI filters (if selected by student)
//     if (filters?.college_id) {
//       eligibleOptions = eligibleOptions.filter((o) => o.college_id === filters.college_id);
//     }

//     if (filters?.course_id) {
//       eligibleOptions = eligibleOptions.filter((o) => o.course_id === filters.course_id);
//     }

//     return {
//       options: eligibleOptions,
//       available_colleges: availableColleges,
//       available_courses: availableCourses,
//     };
//   }
// }




// //=================================================================
// //             SAMPLE CONTROLLER 
// //===============================================================


// // import { Controller, Post, Body, Query } from '@nestjs/common';
// // import { StudentPortalService } from '@/modules/rules/services/student-portal.service';
// // import { ApplicantEligibilityCheckDto } from '@/modules/rules/services/applicant.dto';

// // @Controller('portal')
// // export class StudentPortalController {
// //   constructor(private readonly portalService: StudentPortalService) {}

// //   @Post('eligible-options')
// //   async getEligibleOptions(
// //     @Body() applicantDto: ApplicantEligibilityCheckDto,
// //     @Query('college_id') collegeId?: string,
// //     @Query('course_id') courseId?: string,
// //   ) {
// //     const result = await this.portalService.getEligibleOptionsForStudent(
// //       applicantDto,
// //       { college_id: collegeId, course_id: courseId },
// //     );

// //     return {
// //       success: true,
// //       total_options: result.options.length,
// //       available_colleges: result.available_colleges, // For College dropdown
// //       available_courses: result.available_courses,   // For Course dropdown
// //       data: result.options,                          // Final filtered list
// //     };
// //   }
// // }