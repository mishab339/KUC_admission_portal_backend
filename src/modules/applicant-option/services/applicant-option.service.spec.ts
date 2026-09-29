// src/modules/admission/services/eligible-options.service.spec.ts
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

// import { EligibleOptionsService } from '@/modules/applicant-option/services/eligible-options.service';
// import { Course } from '@/modules/course/entities/course.entity';
// import { CollegeCourse } from '@/modules/college/entities/college-course.entity';
import {
  mockStudentContext,
  mockCourses,
  mockCollegeCourses,
  COURSE_UUID_MATHS,
  COURSE_UUID_PHYSICS,
  COLLEGE_UUID_GASC,
  COLLEGE_UUID_STC,
  COLLEGE_COURSE_UUID_1,
  COLLEGE_COURSE_UUID_2,
  COLLEGE_COURSE_UUID_3,
} from '@/modules/applicant-option/__mocks__/eligible-option.fixtures';
import { ApplicantOptionService } from '@/modules/applicant-option/services/applicant-option.service';
import { Course } from '@/modules/courses/entities/course.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';

describe('EligibleOptionsService', () => {
  let service: ApplicantOptionService;
  let courseRepository: Repository<Course>;
  let collegeCourseRepository: Repository<CollegeCourse>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ApplicantOptionService,
        {
          provide: getRepositoryToken(Course),
          useValue: { find: jest.fn() },
        },
        {
          provide: getRepositoryToken(CollegeCourse),
          useValue: { find: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<ApplicantOptionService>(ApplicantOptionService);
    courseRepository = module.get(getRepositoryToken(Course));
    collegeCourseRepository = module.get(getRepositoryToken(CollegeCourse));
  });

  it('should evaluate context and return response with UUIDs for all entity IDs', async () => {
    jest
      .spyOn(courseRepository, 'find')
      .mockResolvedValue(mockCourses as Course[]);
    jest
      .spyOn(collegeCourseRepository, 'find')
      .mockResolvedValue(mockCollegeCourses as CollegeCourse[]);

    const result = await service.getFlatEligibleOptions(mockStudentContext);

    // Verify Colleges UUIDs
    expect(result.offeredColleges.map((c) => c.collegeId)).toEqual([
      COLLEGE_UUID_GASC,
      COLLEGE_UUID_STC,
    ]);

    // Verify Mappings UUIDs
    expect(result.collegeCourseMappings).toEqual([
      {
        collegeCourseId: COLLEGE_COURSE_UUID_1,
        collegeId: COLLEGE_UUID_GASC,
        courseId: COURSE_UUID_MATHS,
        totalSeats: 60,
      },
      {
        collegeCourseId: COLLEGE_COURSE_UUID_2,
        collegeId: COLLEGE_UUID_STC,
        courseId: COURSE_UUID_MATHS,
        totalSeats: 40,
      },
      {
        collegeCourseId: COLLEGE_COURSE_UUID_3,
        collegeId: COLLEGE_UUID_GASC,
        courseId: COURSE_UUID_PHYSICS,
        totalSeats: 50,
      },
    ]);
  });
});
