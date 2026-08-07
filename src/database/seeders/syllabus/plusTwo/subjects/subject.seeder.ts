// src/database/seeds/subject.seeder.ts
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { DataSource } from 'typeorm';
import { Subject } from '../../../../../modules/academics/entities/plusTwo/academic-subject.entity';
import * as path from 'path';
import * as fs from 'fs/promises';

export default class SubjectSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    const repository = dataSource.getRepository(Subject);

    // 1. Corrected JSON filename & robust path resolution
    const jsonPath = path.resolve(
      process.cwd(),
      'src/database/seeders/syllabus/plusTwo/subjects/subject.json',
    );

    // Fallback check for compiled production build (dist)
    let fileContent: string;
    try {
      fileContent = await fs.readFile(jsonPath, 'utf-8');
    } catch {
      // Fallback path when running from dist/
      const distPath = path.resolve(
        process.cwd(),
        'dist/database/seeders/syllabus/plusTwo/subjects/subject.json',
      );
      fileContent = await fs.readFile(distPath, 'utf-8');
    }

    const subjects: Partial<Subject>[] = JSON.parse(fileContent);
    await repository
      .createQueryBuilder()
      .insert()
      .into(Subject)
      .values(subjects)
      .orIgnore() // Skips duplicates against unique `subject_name`
      .updateEntity(false)
      .execute();
  }
}
