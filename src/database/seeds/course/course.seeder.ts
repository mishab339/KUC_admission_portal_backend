// seeders/course.seeder.ts
import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import { CourseType } from '@/modules/courses/enum/course-type.enum';
import { Course } from '@/modules/courses/entities/course.entity';
import { CourseCategory } from '@/modules/colleges/enums/course-category.enum';
import * as fs from 'fs/promises';
import * as path from 'path';

// import { Course } from '@/database/seeders/entities/course.entity';
// import { CourseType } from '@/database/seeders/enum/course-type.enum';

export default class CourseSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    const repository = dataSource.getRepository(Course);

    const filePath = path.join(__dirname, './course.seed.json');
    const rawData = await fs.readFile(filePath, 'utf-8');
    const coursesData: Record<string, any>[] = JSON.parse(rawData);

    for (const item of coursesData) {
      const coursePayload = {
        ...item,
        courseType: String(item.courseType).toLowerCase(),
        admissionStartDate: item.admissionStartDate
          ? new Date(item.admissionStartDate)
          : null,
        admissionEndDate: item.admissionEndDate
          ? new Date(item.admissionEndDate)
          : null,
      } as Record<string, any>;

      const existingCourse = await repository.findOne({
        where: { courseCode: coursePayload.courseCode },
      });

      if (existingCourse) {
        await repository.update(existingCourse.id, coursePayload);
        console.log(
          `[CourseSeeder] Updated course: ${coursePayload.courseCode} (${coursePayload.courseName})`,
        );
      } else {
        const newCourse = repository.create(coursePayload);
        await repository.save(newCourse);
        console.log(
          `[CourseSeeder] Inserted course: ${coursePayload.courseCode} (${coursePayload.courseName})`,
        );
      }
    }

    console.log(
      `[CourseSeeder] Seeded ${coursesData.length} course(s) successfully.`,
    );
  }
}
