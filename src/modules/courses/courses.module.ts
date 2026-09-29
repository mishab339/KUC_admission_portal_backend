import { Module } from '@nestjs/common';
import { CourseController } from '@/modules/courses/courses.controller';
import { CourseService } from '@/modules/courses/courses.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from '@/modules/courses/entities/course.entity';
import { RuleEngineService } from '@/modules/courses/services/rule-engine.service';
import { AIRuleGeneratorService } from '@/modules/courses/services/ai-rule-generator.service';
import { AIModule } from '@/common/ai/ai.module';

@Module({
  imports: [TypeOrmModule.forFeature([Course]),AIModule],
  controllers: [CourseController],
  providers: [CourseService,RuleEngineService,AIRuleGeneratorService],
  exports: [CourseService,RuleEngineService],
})
export class CourseModule {}
