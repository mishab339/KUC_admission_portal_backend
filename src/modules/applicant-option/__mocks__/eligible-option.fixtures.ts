import {
  BoardType,
  CategoryType,
  StreamType,
} from '@/modules/applicant/dto/academic-upload.dto';
import { StudentEvaluationContext } from '@/modules/applicant/interfaces/student-evaluation.interface';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { Course } from '@/modules/courses/entities/course.entity';

// Course UUIDs
export const COURSE_UUID_MATHS = 'a1b2c3d4-e5f6-7890-abcd-111111111111';
export const COURSE_UUID_PHYSICS = 'a1b2c3d4-e5f6-7890-abcd-222222222222';
export const COURSE_UUID_CS = 'a1b2c3d4-e5f6-7890-abcd-333333333333';

// College UUIDs
export const COLLEGE_UUID_GASC = 'c1c2c3c4-c5c6-7890-abcd-121212121212';
export const COLLEGE_UUID_STC = 'c1c2c3c4-c5c6-7890-abcd-151515151515';

// CollegeCourse Junction Primary Key UUIDs
export const COLLEGE_COURSE_UUID_1 = 'f1f2f3f4-f5f6-7890-abcd-501501501501';
export const COLLEGE_COURSE_UUID_2 = 'f1f2f3f4-f5f6-7890-abcd-502502502502';
export const COLLEGE_COURSE_UUID_3 = 'f1f2f3f4-f5f6-7890-abcd-503503503503';

export const mockStudentContext: StudentEvaluationContext = {
  applicationId: 'APP-2026-9001',
  isPwbd: false,
  commerceSubjectCount: 0,
  additionalLanguageMarks: {},
  certificates: { NCC_B: false, NCC_C: false, RajyamudraOrNanmamudra: false },
  board: BoardType.KERALA_HSE,
  stream: StreamType.SCIENCE,
  category: CategoryType.GENERAL,
  dob: '31-07-2002',
  taluk: '',
  districtId: 1,
  totalMarksObtained: 1120,
  totalMaxMarks: 1200,
  aggregatePercent: 93,
  relaxedAggregatePercent: 93,
  numberOfAppearance: 1,
  subjectsStudied: ['MATH', 'PHY', 'CHEM', 'ENG'],
  subjectMarks: {
    MATH: 195,
    PHY: 180,
    CHEM: 175,
    ENG: 170,
  },
  subjectMaxMarks: {
    MATH: 200,
    PHY: 200,
    CHEM: 200,
    ENG: 200,
  },
  optionalSubject: ['MATH', 'PHY', 'CHEM'],
  hasNss: true,
  hasNcc: false,
  nccCertType: null,
  hasSpc: false,
  hasScouts: false,
  isExServiceDependent: false,
  prefPrivate: false,
};

export const mockCourses: Partial<Course>[] = [
  {
    id: COURSE_UUID_MATHS,
    courseCode: 'BSC-MATHS',
    courseName: 'B.Sc. Mathematics',
    isActive: true,
    isAdmissionOpen: true,
    eligibilityRule: {
      and: [
        { in: ['MATH', { var: 'subjectsStudied' }] },
        { '>=': [{ var: 'subjectMarks.MATH' }, 100] },
      ],
    },
  },
  {
    id: COURSE_UUID_PHYSICS,
    courseCode: 'BSC-PHYS',
    courseName: 'B.Sc. Physics',
    isActive: true,
    isAdmissionOpen: true,
    eligibilityRule: {
      in: ['PHY', { var: 'subjectsStudied' }],
    },
  },
  {
    id: COURSE_UUID_CS,
    courseCode: 'BSC-CS',
    courseName: 'B.Sc. Computer Science',
    isActive: true,
    isAdmissionOpen: true,
    eligibilityRule: {
      in: ['CS', { var: 'subjectsStudied' }],
    },
  },
];

export const mockCollegeCourses: Partial<CollegeCourse>[] = [
  {
    id: COLLEGE_COURSE_UUID_1,
    collegeId: COLLEGE_UUID_GASC,
    courseId: COURSE_UUID_MATHS,
    isActive: true,
    seatsCount: 60,
    college: {
      id: COLLEGE_UUID_GASC,
      collegeCode: 'GASC',
      collegeName: 'Govt Arts College',
      isActive: true,
    } as any,
  },
  {
    id: COLLEGE_COURSE_UUID_2,
    collegeId: COLLEGE_UUID_STC,
    courseId: COURSE_UUID_MATHS,
    isActive: true,
    seatsCount: 40,
    college: {
      id: COLLEGE_UUID_STC,
      collegeCode: 'STC',
      collegeName: "St. Teresa's College",
      isActive: true,
    } as any,
  },
  {
    id: COLLEGE_COURSE_UUID_3,
    collegeId: COLLEGE_UUID_GASC,
    courseId: COURSE_UUID_PHYSICS,
    isActive: true,
    seatsCount: 50,
    college: {
      id: COLLEGE_UUID_GASC,
      collegeCode: 'GASC',
      collegeName: 'Govt Arts College',
      isActive: true,
    } as any,
  },
];
