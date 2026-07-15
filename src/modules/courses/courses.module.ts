import { Module } from '@nestjs/common';
import { CourseController } from './courses.controller';
import { CourseService } from './courses.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from './entities/course.entity';
import { RuleEngineService } from './services/rule-engine.service';
import { AIRuleGeneratorService } from './services/ai-rule-generator.service';
import { AIModule } from '../../common/ai/ai.module';

@Module({
  imports: [TypeOrmModule.forFeature([Course]),AIModule],
  controllers: [CourseController],
  providers: [CourseService,RuleEngineService,AIRuleGeneratorService],
  exports: [CourseService,RuleEngineService],
})
export class CourseModule {}
