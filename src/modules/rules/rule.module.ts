import { Module } from '@nestjs/common';
import { IndexRuleService } from './services/course-index.service';
import { ContextEnricherService } from './services/context-enricher.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GlobalRule } from './entities/global-rule.entity';
import { GlobalRuleSet } from './entities/global-rule-set.entity';
import { IndexCalculationService } from './services/index-calculation.service';

@Module({
  imports: [TypeOrmModule.forFeature([GlobalRule, GlobalRuleSet])],
  controllers: [],
  providers: [
    IndexRuleService,
    ContextEnricherService,
    IndexCalculationService,
  ],
  exports: [IndexRuleService, ContextEnricherService, IndexCalculationService],
})
export default class RuleModule {}
