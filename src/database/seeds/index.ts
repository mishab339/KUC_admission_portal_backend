// src/database/seeds/index.ts
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager, runSeeder } from 'typeorm-extension';
import AdminSeeder from '@/database/seeds/admin/admin.seeder';
import StateAndDistrictSeeder from '@/database/seeds/stateAndDistrict/stateAndDistrict.seeder';
import EducationBoardSeeder from '@/database/seeds/syllabus/plusTwo/boards/board.seeder';
import StreamSeeder from '@/database/seeds/syllabus/plusTwo/streams/stream.seeder';
import SectionSeeder from '@/database/seeds/syllabus/plusTwo/sections/section.seeder';
import QualifyingBoardSeeder from './academicMaster/qualifying-board.seeder';
import SubjectSeeder from '@/database/seeds/syllabus/plusTwo/subjects/subject.seeder';
import CourseSeeder from '@/database/seeds/course/course.seeder';
import GlobalRuleSeeder from '@/database/seeds/rule/global-rule.seeder';
import GlobalRuleSetSeeder from '@/database/seeds/rule/global-rule-set.seeder';
import { CollegeCourseSeeder1795606275033 } from './college-course/1795606275033-college-course.seeder';
import { CollegeCategorySeatSeeder1793973150339 } from './college-category-seat/1793973150339-college-category-seat.seeder';
import { StatutoryQuota1793968641493 } from './statutory-quota/1793969120115-statutory-quota.seeder';
import { NomineeSeeder1793800751113 } from './nominee/1793800751113-Nominee.seeder';
import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { CollegeCategorySeatDistribution } from '@/modules/seat-matrix/entities/college-category-seat-distribution.entity';
import { GlobalStatutoryQuota } from '@/modules/seat-matrix/entities/global-statutory-quota.entity';
import { Nominee } from '@/modules/nominee/entities/nominee.entity';
import CollegeSeeder from '@/database/seeds/college/college.seeder';
import UserSeeder from '@/database/seeds/users/user.seeder';
// import { config } from 'dotenv';

// config({
//   path: ['.env.development.local', '.env'],
// });

export default class MainSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    console.log('🚀 MainSeeder Running: Initiating Master Seeding Pipeline...');

    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await runSeeder(dataSource, AdminSeeder);
      await runSeeder(dataSource, StateAndDistrictSeeder);
      await runSeeder(dataSource, EducationBoardSeeder);
      await runSeeder(dataSource, StreamSeeder);
      await runSeeder(dataSource, SectionSeeder);
      await runSeeder(dataSource, SubjectSeeder);
      await runSeeder(dataSource, QualifyingBoardSeeder);
      await runSeeder(dataSource, CourseSeeder);
      await runSeeder(dataSource, GlobalRuleSetSeeder);
      await runSeeder(dataSource, GlobalRuleSeeder);
      await runSeeder(dataSource, CollegeSeeder);
      // Bootstrap empty tables only. Existing seat approvals must not be overwritten.
      if (!(await dataSource.getRepository(CollegeCourse).exists()))
        await runSeeder(dataSource, CollegeCourseSeeder1795606275033);
      if (!(await dataSource.getRepository(CollegeCategorySeatDistribution).exists()))
        await runSeeder(dataSource, CollegeCategorySeatSeeder1793973150339);
      if (!(await dataSource.getRepository(GlobalStatutoryQuota).exists()))
        await runSeeder(dataSource, StatutoryQuota1793968641493);
      if (!(await dataSource.getRepository(Nominee).exists()))
        await runSeeder(dataSource, NomineeSeeder1793800751113);
      if (process.env.NODE_ENV !== 'production') {
        await runSeeder(dataSource, UserSeeder);
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }

    console.log('✅ MainSeeder Completed: All pipelines finished.');
  }
}
