import { Module } from '@nestjs/common';
import { IndexRuleService } from '@/modules/rules/services/course-index.service';
import { ContextEnricherService } from '@/modules/rules/services/context-enricher.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GlobalRule } from '@/modules/rules/entities/global-rule.entity';
import { GlobalRuleSet } from '@/modules/rules/entities/global-rule-set.entity';
import { IndexCalculationService } from '@/modules/rules/services/index-calculation.service';
import { Course } from '@/modules/courses/entities/course.entity';
import { College } from '@/modules/colleges/entities/college.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([GlobalRule, GlobalRuleSet, Course, College]),
  ],
  controllers: [],
  providers: [
    IndexRuleService,
    ContextEnricherService,
    IndexCalculationService,
  ],
  exports: [IndexRuleService, ContextEnricherService, IndexCalculationService],
})
export default class RuleModule {}
