import { CollegeCourse } from '@/modules/colleges/entities/college-course.entity';
import { College } from '@/modules/colleges/entities/college.entity';
import { Course } from '@/modules/courses/entities/course.entity';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { Seeder, SeederFactoryManager } from 'typeorm-extension';

export class CollegeCourseSeeder1795606275033 implements Seeder {
  track = false;

  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<any> {
    const collegeRepo = dataSource.getRepository(College);
    const courseRepo = dataSource.getRepository(Course);
    const filePath = join(__dirname, './college-course.seed.json');
    const rawData = await readFile(filePath, 'utf-8');
    const collegeCourseData: Record<string, any>[] = JSON.parse(rawData);

    const [colleges, courses] = await Promise.all([
      collegeRepo.find({ select: { id: true, collegeCode: true } }),
      courseRepo.find({ select: { id: true, courseCode: true } }),
    ]);

    const collegeMap = new Map(
      colleges.map((c) => [c.collegeCode.trim(), c.id]),
    );
    const courseMap = new Map(courses.map((c) => [c.courseCode.trim(), c.id]));

    // 2. Resolve collegeCode & courseCode to UUIDs and validate references
    const missingColleges = new Set<string>();
    const missingCourses = new Set<string>();
    const validRecords: Partial<CollegeCourse>[] = [];

    for (const item of collegeCourseData) {
      const collegeId = collegeMap.get(item.collegeCode.trim());
      const courseId = courseMap.get(item.courseCode.trim());

      if (!collegeId) {
        missingColleges.add(item.collegeCode);
        continue;
      }

      if (!courseId) {
        missingCourses.add(item.courseCode);
        continue;
      }

      validRecords.push({
        collegeId,
        courseId,
        category: item.category,
        seatsCount: item.seatsCount,
        collegeSpecificFee: item.collegeSpecificFee,
        isActive: item.isActive ?? true,
      });
    }

    if (missingColleges.size > 0 || missingCourses.size > 0) {
      const errors: string[] = [];
      if (missingColleges.size > 0) {
        errors.push(`Missing collegeCodes: ${[...missingColleges].join(', ')}`);
      }

      if (missingCourses.size > 0) {
        if (missingCourses.size > 0) {
          errors.push(`Missing courseCodes: ${[...missingCourses].join(', ')}`);
        }
      }
      throw new Error(
        `CollegeCourseSeeder failed due to unresolved references (${errors.join(' | ')}). Ensure CollegeSeeder and CourseSeeder run first.`,
      );
    }

    // 3. Batch upsert inside a transaction using @Unique(['collegeId', 'courseId', 'category'])
    const CHUNK_SIZE = 100;
    await dataSource.transaction(async (manager) => {
      const collegeCourseRepo = manager.getRepository(CollegeCourse);
      for (let i = 0; i < validRecords.length; i += CHUNK_SIZE) {
        const chunk = validRecords.slice(i, i + CHUNK_SIZE);

        await collegeCourseRepo.upsert(chunk, {
          conflictPaths: ['collegeId', 'courseId', 'category'],
          skipUpdateIfNoValuesChanged: true,
        });

        //   await collegeCourseRepo
        //     .createQueryBuilder()
        //     .insert()
        //     .into(CollegeCourse)
        //     .values(chunk)
        //     .orUpdate(
        //       [
        //         'seats_count',
        //         'college_specific_fee',
        //         'is_active',
        //         'updated_at',
        //       ],
        //       ['college_id', 'course_id', 'category'],
        //     )
        //     .execute();
      }
    });

    console.log(
      `[CollegeCourseSeeder] Seeded/updated ${validRecords.length} college-course allocations.`,
    );
  }
}
