import { DataSource, EntityManager } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { User } from '@/modules/users/entities/user.entity';
import { Application } from '@/modules/applications/entities/application.entity';
import { ApplicationType } from '@/modules/applications/enum/application-type.enum';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { ApplicationSteps } from '@/modules/applications/enum/application-steps.enum';
import { FeeCategory } from '@/modules/applications/enum/fee-category.enum';
import { NestFactory } from '@nestjs/core';
import { ApplicantProfile } from '@/modules/applicant/entities/applicant-profile.entity';
import { ApplicantReservation } from '@/modules/reservation/entities/applicant-reservation.entity';
import {
  AcademicLevel,
  ApplicantAcademic,
  ExamType,
  MarkGradeType,
} from '@/modules/academics/entities/applicant-academic.entity';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';

export default class UserSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    // Dynamically import AppModule inside the async run method
    const { AppModule } = await import('@/app.module');
    const { faker } = await import('@faker-js/faker');
    const { ApplicationNumberService } =
      await import('@/modules/applications/services/application-number.service');

    // 1. Boot NestJS context to resolve ApplicationNumberService
    const app = await NestFactory.createApplicationContext(AppModule, {
      logger: ['error'],
    });

    try {
      const userFactory = factoryManager.get(User);
      const profileFactory = factoryManager.get(ApplicantProfile);
      const applicationNumberService = app.get(ApplicationNumberService);

      // Fetch all available college courses to pick options from
      const collegeCourses = await dataSource
        .getRepository(CollegeCourse)
        .find({ select: ['id'] });

      if (collegeCourses.length === 0) {
        console.warn(
          '⚠️ No CollegeCourses found. Ensure CollegeCourses are seeded before running UserSeeder.',
        );
      }

      const TOTAL_USERS = 500;

      console.log(
        `Generating ${TOTAL_USERS} users and applications inside an active transaction...`,
      );

      // 2. Execute everything inside a transaction to support pessimistic locks & atomic insertion
      await dataSource.transaction(
        async (transactionalEntityManager: EntityManager) => {
          for (let i = 0; i < TOTAL_USERS; i++) {
            // A. Generate unique application number via service (uses pessimistic lock)
            const appNumber = await applicationNumberService.generate(
              transactionalEntityManager,
            );

            // B. Create fake User instance in memory
            const user = await userFactory.make({
              applicationNumber: appNumber,
            });

            // Save User first to generate user.id
            const savedUser = await transactionalEntityManager.save(User, user);

            // C. Create corresponding Application instance linked to savedUser.id
            const application = transactionalEntityManager.create(Application, {
              userId: savedUser.id,
              applicationNumber: appNumber,
              applicationType: ApplicationType.UG, // Adjust enum value to match your domain (e.g., UG, PG)
              status: ApplicationStatus.DRAFT,
              feeCategory: FeeCategory.GENERAL,
              currentStep: ApplicationSteps.STEP_1_PERSONAL,
              isLocked: false,
              isFrozen: false,
            });

            // Save Application
            const savedApp = await transactionalEntityManager.save(
              Application,
              application,
            );

            // D. Create & Save ApplicantProfile linked to savedApp.id
            const profileObj = await profileFactory.make({
              applicationId: savedApp.id,
              fullName: savedUser.name,
              email: savedUser.email,
              mobileNumber: savedUser.mobileNumber.slice(-10), // Ensure 10 digits max
            });
            await transactionalEntityManager.save(ApplicantProfile, profileObj);

            // E. Create & Save ApplicantReservation linked to savedApp.id
            const reservationObj = transactionalEntityManager.create(
              ApplicantReservation,
              {
                applicationId: savedApp.id,
                religionId: faker.number.int({ min: 1, max: 5 }),
                categoryId: faker.number.int({ min: 1, max: 6 }),
                casteId: faker.number.int({ min: 1, max: 20 }),
                creamyLayerCategory: 'not_applicable',
                isEligibleForCommunityReservation: faker.datatype.boolean(),
                isOec: false,
                isPwbd: faker.datatype.boolean({ probability: 0.05 }), // 5% chance
                isEws: faker.datatype.boolean({ probability: 0.1 }),
                hasNss: faker.datatype.boolean({ probability: 0.2 }),
                hasNcc: faker.datatype.boolean({ probability: 0.15 }),
                hasSpc: faker.datatype.boolean({ probability: 0.1 }),
                hasScouts: faker.datatype.boolean({ probability: 0.1 }),
                isExServiceDependent: false,
                prefPrivate: faker.datatype.boolean(),
                regularDegreeCompleted: false,
                age: faker.number.int({ min: 17, max: 23 }),
                isSportsQuota: faker.datatype.boolean({ probability: 0.08 }),
              },
            );

            await transactionalEntityManager.save(
              ApplicantReservation,
              reservationObj,
            );

            // 6. Applicant Academic (Higher Secondary 12th Marks)
            const totalMaxMark = 1200;
            const totalObtainedMark = faker.number.int({ min: 480, max: 1180 }); // 40% to 98%
            const percentage = Number(
              ((totalObtainedMark / totalMaxMark) * 100).toFixed(2),
            );

            const academicObj = transactionalEntityManager.create(
              ApplicantAcademic,
              {
                applicationId: savedApp.id,
                levelType: AcademicLevel.HIGHER_SECONDARY,
                typeOfExamination: ExamType.REGULAR,
                registerNumber: faker.string.alphanumeric(10).toUpperCase(),
                passingMonthYear: 'MARCH 2026',
                boardId: 1, // Default Higher Secondary Board ID
                streamId: faker.helpers.arrayElement([1, 2, 3]), // Science, Commerce, Humanities
                totalMaxMark,
                totalObtainedMark,
                englishMark: faker.number.int({ min: 40, max: 200 }),
                numberOfAppearance: 1,
                markOrGrade: MarkGradeType.MARK,
                isArabic: false,
                percentage,
              },
            );
            await transactionalEntityManager.save(
              ApplicantAcademic,
              academicObj,
            );
            // 7. Applicant Options (Select up to 5 unique college course preferences)
            if (collegeCourses.length > 0) {
              // Pick up to 5 unique random courses for this applicant
              const selectedCourses = faker.helpers.arrayElements(
                collegeCourses,
                Math.min(5, collegeCourses.length),
              );
              for (
                let priority = 0;
                priority < selectedCourses.length;
                priority++
              ) {
                const course = selectedCourses[priority];

                // Save Option
                const optionObj = transactionalEntityManager.create(
                  ApplicantOption,
                  {
                    applicationId: savedApp.id,
                    collegeCourseId: course.id,
                    priorityNumber: priority + 1,
                    isActive: true,
                    createdBy: savedUser.id,
                  },
                );
                const savedOption = await transactionalEntityManager.save(
                  ApplicantOption,
                  optionObj,
                );

                // 8. Applicant Index for this Option
                const baseSubjectMark = faker.number.float({
                  min: 120,
                  max: 200,
                  fractionDigits: 2,
                });
                const bonusMark = faker.helpers.arrayElement([0, 15, 20]);
                const handicapDeduction = 0;
                const computedTotalIndex =
                  totalObtainedMark +
                  baseSubjectMark +
                  bonusMark -
                  handicapDeduction;

                const indexObj = transactionalEntityManager.create(
                  ApplicantIndex,
                  {
                    applicantOptionId: savedOption.id,
                    status: IndexComputationStatus.COMPUTED,
                    totalIndex: computedTotalIndex.toFixed(2),
                    subjectMark: baseSubjectMark.toFixed(2),
                    isEligible: true,
                    ineligibilityReason: null,
                    ruleSetVersion: 'v1.0.0',
                    errorMessage: null,
                    attempts: 1,
                    computedAt: new Date(),
                    breakdown: {
                      baseMarks: baseSubjectMark,
                      bonusMarks: bonusMark,
                      handicapMarks: handicapDeduction,
                      normalizedPercentage: percentage,
                    } as any,
                  },
                );

                await transactionalEntityManager.save(ApplicantIndex, indexObj);
              }
            }
          }
        },
      );

      console.log(
        `✅ SUCCESS: Created ${TOTAL_USERS} Users and Applications successfully!`,
      );
    } catch (error) {
      console.error('❌ UserSeeder failed:', error);
      throw error;
    } finally {
      // 3. Close NestJS context so the terminal process exits cleanly
      await app.close();
    }
  }
}
