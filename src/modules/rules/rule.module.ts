import { Module } from '@nestjs/common';
// import { EligibilityRuleService } from './services/course-eligibility.service';
import { IndexRuleService } from './services/course-index.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GlobalRule } from './entities/global-rule.entity';
import { GlobalRuleSet } from './entities/global-rule-set.entity';

@Module({
  imports: [TypeOrmModule.forFeature([GlobalRule, GlobalRuleSet])],
  controllers: [],
  providers: [IndexRuleService],
  exports: [ IndexRuleService],
})
export default class RuleModule {}
