// src/database/seeds/subject.seeder.ts
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { DataSource } from 'typeorm';
import { Subject } from '@/modules/academics/entities/plusTwo/academic-subject.entity';
import * as path from 'path';
import * as fs from 'fs/promises';

export default class SubjectSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    // 1. Corrected JSON filename & robust path resolution
    const filePath = path.join(__dirname, 'subject.seed.json');
    // Fallback check for compiled production build (dist)
    let fileContent: string;
    try {
      fileContent = await fs.readFile(filePath, 'utf-8');
    } catch {
      // Fallback path when running from dist/
      const distPath = path.resolve(
        process.cwd(),
        'dist/database/seeders/syllabus/plusTwo/subjects/subject.json',
      );
      fileContent = await fs.readFile(distPath, 'utf-8');
    }

    await dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(Subject);
      const { inserts, updates } = planSubjects(
        await repo.find(),
        JSON.parse(fileContent),
      );
      for (const row of inserts) await repo.save(repo.create(row));
      for (const { id, patch } of updates) await repo.update(id, patch);
    });
  }
}

export function planSubjects(existing: Subject[], seed: Subject[]) {
  const inserts: Subject[] = [];
  const updates: { id: number; patch: Partial<Subject> }[] = [];
  for (const item of seed) {
    const byName = existing.find(
      (x) =>
        x.subjectName.trim().toUpperCase() === item.subjectName.toUpperCase(),
    );
    const byCode = existing.find((x) => x.subjectCode === item.subjectCode);
    const row = byCode ?? byName;
    if (!row) {
      inserts.push(item);
      continue;
    }
    if (
      (byName && byName !== row) ||
      (row.subjectCode && row.subjectCode !== item.subjectCode) ||
      row.equivalentCode ||
      (row.groupCodes != null &&
        row.groupCodes.includes('COMMERCE') !==
          item.groupCodes?.includes('COMMERCE'))
    )
      throw Error('Review existing subject mapping for ' + item.subjectCode);
    const groupCodes = row.groupCodes ?? item.groupCodes;
    const addCostumeDesignGroup =
      item.groupCodes?.includes('COSTUME_DESIGN') &&
      !groupCodes?.includes('COSTUME_DESIGN');
    if (!row.subjectCode || row.groupCodes == null || addCostumeDesignGroup)
      updates.push({
        id: row.id,
        patch: {
          subjectCode: item.subjectCode,
          groupCodes: addCostumeDesignGroup
            ? [...(groupCodes ?? []), 'COSTUME_DESIGN']
            : groupCodes,
        },
      });
  }
  return { inserts, updates };
}
