// src/database/seeds/academic-stream.seeder.ts
import { Seeder, SeederFactoryManager } from 'typeorm-extension';
import { DataSource } from 'typeorm';
import { AcademicStream } from '../../../../../modules/academics/entities/plusTwo/academic-stream.entity';
import * as path from 'path';
import * as fs from 'fs/promises';

export default class StreamSeeder implements Seeder {
  public async run(
    dataSource: DataSource,
    factoryManager: SeederFactoryManager,
  ): Promise<void> {
    const repository = dataSource.getRepository(AcademicStream);

    const jsonPath = path.join(__dirname, './stream.json');
    const rawData = await fs.readFile(jsonPath, 'utf-8');
    const streams: Record<string, any>[] = JSON.parse(rawData);

    for (const stream of streams) {
      const exists = await repository.findOneBy({
        streamName: stream.streamName,
      });
      if (!exists) {
        await repository.save(repository.create(stream));
      }
    }
  }
}
