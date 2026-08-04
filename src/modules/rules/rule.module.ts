import { Module } from '@nestjs/common';
import { EligibilityRuleService } from './services/course-eligibility.service';
import { IndexRuleService } from './services/course-index.service';

@Module({
  controllers: [],
  providers: [EligibilityRuleService,IndexRuleService],
  exports: [EligibilityRuleService,IndexRuleService],
})
export default class RuleModule {}
