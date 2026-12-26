// seeders/2-global-rules.seeder.ts
import { DataSource } from 'typeorm';
import { Seeder } from 'typeorm-extension';
import {
  GlobalRuleType,
  RelaxationType,
} from '@/modules/rules/enum/rule-type.enum';
import { GlobalRuleSet } from '@/modules/rules/entities/global-rule-set.entity';
import { GlobalRule } from '@/modules/rules/entities/global-rule.entity';
import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';

export const globalRulesDataset = [
  {
    ruleType: GlobalRuleType.BONUS,
    ruleKey: 'SERVICE_BASE',
    label: 'NCC / NSS / SPC / Scouts-Guides-Ranger-Rower (base)',
    description:
      '15 marks for candidates who participated in NSS/NCC/SPC/Scouts-Guides-Ranger-Rower during the qualifying exam period (Plus Two).',
    mutualExclusionGroup: 'SERVICE_ACTIVITY_BONUS',
    priority: 10,
    marks: 15.0,
    condition: {
      or: [
        { var: 'hasNss' },
        { var: 'hasNcc' },
        { var: 'hasSpc' },
        { var: 'hasScouts' },
      ],
    },
    formula: null,
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.BONUS,
    ruleKey: 'NCC_B_CERT',
    label: "NCC 'B' Certificate",
    description:
      "20 marks (15 base + 5 additional) for NCC cadets holding a 'B' Certificate.",
    mutualExclusionGroup: 'SERVICE_ACTIVITY_BONUS',
    priority: 20,
    marks: 20.0,
    condition: { var: 'certificates.NCC_B' },
    formula: null,
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.BONUS,
    ruleKey: 'NCC_C_CERT',
    label: "NCC 'C' Certificate",
    description:
      "25 marks (15 base + 10 additional) for NCC cadets holding a 'C' Certificate.",
    mutualExclusionGroup: 'SERVICE_ACTIVITY_BONUS',
    priority: 30,
    marks: 25.0,
    condition: { var: 'certificates.NCC_C' },
    formula: null,
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.BONUS,
    ruleKey: 'RAJYAMUDRA_NANMAMUDRA',
    label: 'Rajyamudra / Nanmamudra (Scouts/Guides/Ranger/Rower)',
    description:
      '15 marks for candidates holding Rajyamudra/Nanmamudra certificate at higher secondary level.',
    mutualExclusionGroup: 'SERVICE_ACTIVITY_BONUS',
    priority: 10,
    marks: 15.0,
    condition: { var: 'certificates.RajyamudraOrNanmamudra' },
    formula: null,
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.BONUS,
    ruleKey: 'EX_SERVICEMAN',
    label: 'Ex-servicemen / dependants',
    description:
      '15 marks for ex-servicemen and widows/children of Jawans and Ex-servicemen (Army/Navy/Airforce only, not paramilitary/CAPF/GREF/Coast Guard).',
    mutualExclusionGroup: null,
    priority: 0,
    marks: 15.0,
    condition: { var: 'isExServiceDependent' },
    formula: null,
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.WEIGHTAGE,
    ruleKey: 'DISTRICT_WEIGHTAGE',
    label: 'District weightage (Govt./Aided colleges)',
    description:
      '10 marks for applicants to Govt./Aided colleges who belong to the district in which the college is situated.',
    mutualExclusionGroup: 'LOCATION_WEIGHTAGE',
    priority: 10,
    marks: 10.0,
    condition: {
      and: [
        {
          in: [
            { var: 'collegeType' },
            [CollegeCategory.GOVERNMENT, CollegeCategory.AIDED],
          ],
        },
        { '==': [{ var: 'districtId' }, { var: 'collegeDistrict' }] },
      ],
    },
    formula: null,
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.WEIGHTAGE,
    ruleKey: 'TALUK_WEIGHTAGE',
    label: 'Taluk weightage (unaided colleges)',
    description: '10 marks for applicants to unaided colleges at Taluk level.',
    mutualExclusionGroup: 'LOCATION_WEIGHTAGE',
    priority: 10,
    marks: 10.0,
    condition: {
      and: [
        { '==': [{ var: 'collegeType' }, CollegeCategory.SELF_FINANCE] },
        { '==': [{ var: 'candidateTaluk' }, { var: 'collegeTaluk' }] },
      ],
    },
    formula: null,
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.WEIGHTAGE,
    ruleKey: 'WAYANAD_ST_WEIGHTAGE',
    label: 'Wayanad ST weightage',
    description:
      '20 marks for ST applicants of Wayanad district applying to Wayanad-district colleges under Kannur University (Order No. Acad./D2/2805/2017).',
    mutualExclusionGroup: null,
    priority: 0,
    marks: 20.0,
    condition: {
      and: [
        { '==': [{ var: 'category' }, 'ST'] },
        { '==': [{ var: 'districtId' }, { var: 'collegeDistrict' }] },
        { '==': [{ var: 'collegeDistrictName' }, 'WAYANAD'] },
      ],
    },
    formula: null,
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.DEDUCTION,
    ruleKey: 'REPEAT_ATTEMPT_DEDUCTION',
    label: 'Repeat-attempt deduction',
    description:
      '10 marks lost per successive attempt after the first attempt at the qualifying exam, capped at -25. Betterment attempts do not count as an attempt.',
    mutualExclusionGroup: null,
    priority: 0,
    marks: null,
    condition: null,
    formula: {
      min: [
        {
          '*': [10, { max: [{ '-': [{ var: 'numberOfAppearance' }, 1] }, 0] }],
        },
        25,
      ],
    },
    relaxationType: null,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.RELAXATION,
    ruleKey: 'SC',
    label: 'SC minimum-mark relaxation',
    description: 'Pass minimum required (no percentage threshold).',
    mutualExclusionGroup: null,
    priority: 0,
    marks: null,
    condition: { '==': [{ var: 'category' }, 'SC'] },
    formula: null,
    relaxationType: RelaxationType.PASS_MINIMUM,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.RELAXATION,
    ruleKey: 'ST',
    label: 'ST minimum-mark relaxation',
    description: 'Pass minimum required (no percentage threshold).',
    mutualExclusionGroup: null,
    priority: 0,
    marks: null,
    condition: { '==': [{ var: 'category' }, 'ST'] },
    formula: null,
    relaxationType: RelaxationType.PASS_MINIMUM,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.RELAXATION,
    ruleKey: 'PWBD',
    label: 'PWBD minimum-mark relaxation',
    description: 'Pass minimum required (no percentage threshold).',
    mutualExclusionGroup: null,
    priority: 0,
    marks: null,
    condition: { var: 'isPwbd' },
    formula: null,
    relaxationType: RelaxationType.PASS_MINIMUM,
    relaxationValue: null,
    isActive: true,
  },
  {
    ruleType: GlobalRuleType.RELAXATION,
    ruleKey: 'SEBC',
    label: 'SEBC minimum-mark relaxation',
    description: '5% relaxation from the prescribed minimum for admission.',
    mutualExclusionGroup: null,
    priority: 0,
    marks: null,
    condition: {
      in: [
        { var: 'category' },
        ['SEBC', 'SEBC_MU', 'SEBC_OBH', 'SEBC_ETB', 'SEBC_LC', 'SEBC_OBX'],
      ],
    },
    formula: null,
    relaxationType: RelaxationType.PERCENT_RELAXATION,
    relaxationValue: 5.0,
    isActive: true,
  },
];

export default class GlobalRuleSeeder implements Seeder {
  public async run(dataSource: DataSource): Promise<void> {
    const ruleSetRepo = dataSource.getRepository(GlobalRuleSet);
    const ruleRepo = dataSource.getRepository(GlobalRule);

    const ruleSet = await ruleSetRepo.findOne({
      where: { admissionYear: '2025-26' },
    });

    if (!ruleSet) {
      throw new Error(
        "GlobalRuleSet '2025-26' not found. Execute GlobalRuleSetSeeder first.",
      );
    }

    for (const ruleData of globalRulesDataset) {
      const existingRule = await ruleRepo.findOne({
        where: {
          ruleSetId: ruleSet.id,
          ruleKey: ruleData.ruleKey,
        },
      });

      if (existingRule) {
        await ruleRepo.update(existingRule.id, {
          ...ruleData,
          ruleSetId: ruleSet.id,
        });
      } else {
        const newRule = ruleRepo.create({
          ...ruleData,
          ruleSetId: ruleSet.id,
        });
        await ruleRepo.save(newRule);
      }
    }

    console.log(
      `[GlobalRuleSeeder] Seeded ${globalRulesDataset.length} rules for admission year 2025-26.`,
    );
  }
}
