// seeders/1-global-rule-set.seeder.ts
import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import { GlobalRuleSet } from '../../../modules/rules/entities/global-rule-set.entity';


export const globalRuleSetData = {
  admissionYear: '2025-26',
  isActive: true,
  effectiveFrom: new Date('2025-05-30'),
  effectiveTo: null,
  tieBreakOrder: [
    'marksOfOptedSubject',
    'marksOfEnglish',
    'dateOfBirth_olderRankedHigher',
  ],
};

export default class GlobalRuleSetSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    const repository = dataSource.getRepository(GlobalRuleSet);

    const existingRuleSet = await repository.findOne({
      where: { admissionYear: globalRuleSetData.admissionYear },
    });

    if (existingRuleSet) {
      await repository.update(existingRuleSet.id, globalRuleSetData);
      console.log(
        `[GlobalRuleSetSeeder] Updated Rule Set for ${globalRuleSetData.admissionYear}`,
      );
    } else {
      const newRuleSet = repository.create(globalRuleSetData);
      await repository.save(newRuleSet);
      console.log(
        `[GlobalRuleSetSeeder] Inserted Rule Set for ${globalRuleSetData.admissionYear}`,
      );
    }
  }
}