import { InjectRepository } from '@nestjs/typeorm';
import { StudentAcademicProfileDto } from '../../applicant/dto/academic-upload.dto';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { profile } from 'console';
import { CollegeCourse } from '../../colleges/entities/college-course.entity';
import { EligibilityRuleService } from '../../rules/services/course-eligibility.service';
import { CollegeCategory } from '../../colleges/enums/college-category.enum';
import { ApplicantAcademic } from '../../academics/entities/applicant-academic.entity';
import { ApplicantReservation } from '../../reservation/entities/applicant-reservation.entity';
import { ApplicantProfile } from '../../applicant/entities/applicant.entity';

export class EligibilityService {
  constructor(
    @InjectRepository(ApplicantAcademic)
    private readonly academicRepo: Repository<ApplicantAcademic>,
    @InjectRepository(ApplicantReservation)
    private readonly reservationRepo: Repository<ApplicantReservation>,
    @InjectRepository(ApplicantProfile)
    private readonly applicantProfile: Repository<ApplicantProfile>,
    @InjectRepository(CollegeCourse)
    private readonly collegeCourseRepo: Repository<CollegeCourse>,

    private readonly ruleService: EligibilityRuleService,
  ) {}

  async getApplicantEligibilityProfile(
    applicationId: string,
  ): Promise<StudentAcademicProfileDto> {
    
    const [academic, reservation, profile] = await Promise.all([
      this.academicRepo.findOne({
        where: { applicationId },
        relations: ['subjectMarks'],
      }),
      this.reservationRepo.findOne({ where: { applicationId } }),
      this.applicantProfile.findOne({ where: { applicationId } }),
    ]);

    if (!academic) {
      throw new NotFoundException(
        `Academic details not found for student ID: ${applicationId}`,
      );
    }

    if (!reservation) {
      throw new NotFoundException(
        `Reservation details not found for student ID: ${applicationId}`,
      );
    }

    if (!profile) {
      throw new NotFoundException(
        `Reservation details not found for student ID: ${applicationId}`,
      );
    }

    return {
      applicationId,
      board: academic.boardStream.board as any,
      stream: academic.boardStream.stream as any,
      totalMarksObtained: academic.totalObtainedMark,
      totalMaxMarks: academic.totalMaxMark,
      yearAttempts: academic.numberOfAppearance,
      subjects: academic.subjectMarks.map((m) => ({
        subjectName: m.sectionSubject.subject.subjectName,
        marksObtained: m.obtainedMarks,
        maxMarks: m.maxMarks,
      })),
      category: (reservation.category?.code || 'GENERAL') as any,
      districtId: profile.district.id,
      prefPrivate: reservation.prefPrivate ?? false,
      // Boolean weightage flags
      hasNss: reservation.hasNss,
      hasNcc: reservation.hasNcc,
      nccCertType: reservation.nccCertificateType,
      hasSpc: reservation.hasSpc,
      hasScouts: reservation.hasScouts,
      isExServiceDependent: reservation.isExServiceDependent,

      // Convenience flag: true if student has at least one of these weightages
      nssOrNccOrSpc:
        reservation.hasNss || reservation.hasNcc || reservation.hasSpc,
    };
  }

  /**
   * Evaluates eligibility and returns available offerings with dynamic district bonus check
   */
  async getEligibilityCollegeCourses(
    applicationId: string,
    collegeId?: string,
    courseId?: string,
  ) {
    // 1. Get merged profile
    const profile = await this.getApplicantEligibilityProfile(applicationId);

    // 2. Query active college-course offerings
    const allCollegeCourse = await this.collegeCourseRepo
      .createQueryBuilder('cc')
      .innerJoinAndSelect('cc.college', 'college')
      .innerJoinAndSelect('cc.course', 'course')
      .where('cc.isActive = :active', { active: true })
      .andWhere('college.isActive = :collegeActive', { collegeActive: true })
      .andWhere('course.isActive = :courseActive', { courseActive: true })
      .getMany();

    // let eligibleOfferings = allCollegeCourse.filter((cc) =>
    //   this.ruleService.checkEligibility(profile, cc.course.eligibilityRule),
    // );

    // // 4. Filter by Private College Preference
    // // - If prefPrivate is FALSE: Exclude private/self-financing colleges.
    // // - If prefPrivate is TRUE: Include both Government/Aided AND Private colleges.
    // if (!profile.prefPrivate) {
    //   eligibleOfferings = eligibleOfferings.filter(
    //     (cc) => cc.college.collegeCategory !== CollegeCategory.SELF_FINANCE, // Or use: cc.college.collegeCategory !== CollegeCategory.SELF_FINANCING
    //   );
    // }
    // 4. Build map for distinct frontend dropdown options
    const availableCollegesMap = new Map();
    const availableCoursesMap = new Map();

    // eligibleOfferings.forEach((cc) => {
    //   if (!availableCollegesMap.has(cc.college.id)) {
    //     availableCollegesMap.set(cc.college.id, {
    //       id: cc.college.id,
    //       collegeCode: cc.college.collegeCode,
    //       collegeName: cc.college.collegeName,
    //       district: cc.college.district,
    //     });
    //   }

    //   if (!availableCoursesMap.has(cc.course.id)) {
    //     availableCoursesMap.set(cc.course.id, {
    //       id: cc.course.id,
    //       courseCode: cc.course.courseCode,
    //       courseName: cc.course.courseName,
    //       courseType: cc.course.courseType,
    //     });
    //   }
    // });

    // 5. Apply user selection filters
    // let filteredList = eligibleOfferings;
    // if (collegeId) {
    //   filteredList = filteredList.filter((cc) => cc.college.id === collegeId);
    // }
    // if (courseId) {
    //   filteredList = filteredList.filter((cc) => cc.course.id === courseId);
    // }

    // const eligibleCollegeCourse = filteredList.map((cc) => {
    //   const isSameDistrict = profile.districtId === cc.college.district.id;
    //   return {
    //     collegeCourseId: cc.id,
    //     collegeId: cc.college.id,
    //     collegeName: cc.college.collegeName,
    //     collegeDistrict: cc.college.district,
    //     courseId: cc.course.id,
    //     courseName: cc.course.courseName,
    //     seatsCount: cc.seatsCount,
    //     collegeSpecificFee: cc.collegeSpecificFee,
    //     hasDistrictBonus: isSameDistrict, // Useful flag for UI and Index calculation
    //   };
    // });

    // return {
    //   dropdowns: {
    //     colleges: Array.from(availableCollegesMap.values()),
    //     courses: Array.from(availableCoursesMap.values()),
    //   },
    //   eligibleCollegeCourse,
    // };
  }
}
