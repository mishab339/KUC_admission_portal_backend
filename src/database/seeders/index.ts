// src/database/seeds/index.ts
import { DataSource } from 'typeorm';
import {
  Seeder,
  SeederFactoryManager,
  runSeeder,
  runSeeders,
} from 'typeorm-extension';
import AdminSeeder from '@/database/seeders/admin/admin.seeder';
import StateAndDistrictSeeder from '@/database/seeders/stateAndDistrict/stateAndDistrict.seed';
import ReligionCastSeeder from '@/database/seeders/religionCast/religionCast.seeder';
import EducationBoardSeeder from '@/database/seeders/syllabus/plusTwo/boards/board.seeder';
import StreamSeeder from '@/database/seeders/syllabus/plusTwo/streams/stream.seeder';
import SectionSeeder from '@/database/seeders/syllabus/plusTwo/sections/section.seeder';
import SubjectSeeder from '@/database/seeders/syllabus/plusTwo/subjects/subject.seeder';
import CourseSeeder from '@/database/seeders/course/course.seeder';
import GlobalRuleSeeder from '@/database/seeders/rule/global-rule.seeder';
import GlobalRuleSetSeeder from '@/database/seeders/rule/global-rule-set.seeder';
import CollegeSeeder from '@/database/seeders/college/college.seed';
import UserSeeder from '@/database/seeders/users/user.seeder';
import { config } from 'dotenv';

config({
  path: ['.env.development.local', '.env'],
});

export default class MainSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    console.log('🚀 MainSeeder Running: Initiating Master Seeding Pipeline...');

    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await runSeeder(dataSource, AdminSeeder);
      await runSeeder(dataSource, StateAndDistrictSeeder);
      await runSeeder(dataSource, ReligionCastSeeder);
      await runSeeder(dataSource, EducationBoardSeeder);
      await runSeeder(dataSource, StreamSeeder);
      await runSeeder(dataSource, SectionSeeder);
      await runSeeder(dataSource, SubjectSeeder);
      await runSeeder(dataSource, CourseSeeder);
      await runSeeder(dataSource, GlobalRuleSetSeeder);
      await runSeeder(dataSource, GlobalRuleSeeder);
      await runSeeder(dataSource, CollegeSeeder);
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
