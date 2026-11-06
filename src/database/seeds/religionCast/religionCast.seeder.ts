// src/database/seeds/reservation-master.seeder.ts
import { Seeder } from 'typeorm-extension';
import { DataSource } from 'typeorm';
import { Religion } from '@/modules/reservation/entities/religion.entity';
import { ReservationCategory } from '@/modules/reservation/entities/reservation-category.entity';
import { Caste } from '@/modules/reservation/entities/caste.entity';
import { Logger } from '@nestjs/common';

export default class ReligionCastSeeder implements Seeder {
  private readonly logger = new Logger(ReligionCastSeeder.name);
  public async run(dataSource: DataSource): Promise<void> {
    // 1. Seed Religions

    const religionData = [
      { name: 'Hinduism', code: 'HIND', isActive: true },
      { name: 'Islam', code: 'ISLM', isActive: true },
      { name: 'Christianity', code: 'CHRI', isActive: true },
      { name: 'Sikhism', code: 'SIKH', isActive: true },
      { name: 'Buddhism', code: 'BUDD', isActive: true },
      { name: 'Jainism', code: 'JAIN', isActive: true },
    ];

    console.log(religionData);
    await dataSource
      .createQueryBuilder()
      .insert()
      .into(Religion)
      .values(religionData)
      .orIgnore()
      .updateEntity(false) // Prevents crashes on unique code conflict if rerun
      .execute();

    // Fetch inserted religions to map their dynamic database IDs
    const religions = await dataSource.getRepository(Religion).find();
    const religionMap = new Map<string, number>(
      religions.map((r) => [r.code, r.id]),
    );
    console.log(religionMap);
    // 2. Seed Reservation Categories
    const categoryData = [
      {
        name: 'General / Unreserved',
        code: 'GEN',
        religionId: null,
        isLayerIndependent: true,
      },
      {
        name: 'Muslim',
        code: 'SEBC_MU',
        religionId: null,
        isLayerIndependent: false,
      },
      {
        name: 'Latin Catholic',
        code: 'SEBC_LC',
        religionId: null,
        isLayerIndependent: false,
      },
      {
        name: 'Other Backward Christian',
        code: 'SEBC_OBX',
        religionId: null,
        isLayerIndependent: false,
      },
      {
        name: 'Other Backward Hindu',
        code: 'SEBC_OBH',
        religionId: null,
        isLayerIndependent: false,
      },
      {
        name: 'Scheduled Castes',
        code: 'SC',
        religionId: null,
        isLayerIndependent: true,
      },
      {
        name: 'Scheduled Tribes',
        code: 'ST',
        religionId: null,
        isLayerIndependent: true,
      },
      {
        name: 'Economically Weaker Sections',
        code: 'EWS',
        religionId: null,
        isLayerIndependent: true,
      },
      // Example of religion-specific category reservation if applicable (e.g., Muslim OBC)
      {
        name: 'OBC (Muslim)',
        code: 'OBC_M',
        religionId: religionMap.get('ISLM'),
        isLayerIndependent: false,
      },
    ];
    console.log(categoryData);
    await dataSource
      .createQueryBuilder()
      .insert()
      .into(ReservationCategory)
      .values(categoryData)
      .orIgnore()
      .updateEntity(false)
      .execute();

    // Fetch inserted categories to map IDs for Castes
    const categories = await dataSource
      .getRepository(ReservationCategory)
      .find();
    const categoryMap = new Map<string, number>(
      categories.map((c) => [c.code, c.id]),
    );
    console.log(categoryMap);
    // 3. Seed Castes
    const casteData = [
      // General Category Castes
      { name: 'Brahmin', categoryId: categoryMap.get('GEN') },
      { name: 'Rajput', categoryId: categoryMap.get('GEN') },

      // OBC Category Castes
      { name: 'Yadav', categoryId: categoryMap.get('OBC') },
      { name: 'Kurmi', categoryId: categoryMap.get('OBC') },

      // SC Category Castes
      { name: 'Chamar', categoryId: categoryMap.get('SC') },
      { name: 'Dhobi', categoryId: categoryMap.get('SC') },

      // ST Category Castes
      { name: 'Gond', categoryId: categoryMap.get('ST') },
      { name: 'Santhal', categoryId: categoryMap.get('ST') },

      // Religion-Linked Category Castes
      { name: 'Ansari', categoryId: categoryMap.get('OBC_M') },
    ];

    await dataSource
      .createQueryBuilder()
      .insert()
      .into(Caste)
      .values(casteData)
      .orIgnore()
      .updateEntity(false)
      .execute();

    this.logger.log(
      '[SEED] Religion, Reservation Category and Caste master data seeded successfully.',
    );
  }
}
