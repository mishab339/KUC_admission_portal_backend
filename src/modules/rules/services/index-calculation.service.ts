import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { GlobalRuleSet } from '../entities/global-rule-set.entity';
import { Repository } from 'typeorm';
import { Course } from '../../courses/entities/course.entity';
import { College } from '../../colleges/entities/college.entity';
import { OptionIndexMarkResult } from '../interfaces/option-index-mark.interface';
import { StudentEvaluationContext } from '../../applicant/interfaces/student-evaluation.interface';

@Injectable()
export class IndexCalculationService {
  constructor(
    @InjectRepository(GlobalRuleSet)
    private readonly globalRuleSetRepository: Repository<GlobalRuleSet>,
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(College)
    private readonly collegeRepository: Repository<College>,
  ) {}

  /**
   * Calculates the index mark for a specific Course + College combination.
   */
//   async calculateOptionIndexMark(
//     courseId: string,
//     collegeId: string,
//     context:StudentEvaluationContext
//   ): Promise<OptionIndexMarkResult> {
//     // 1. Fetch Course and College
//     const course = await this.courseRepository.findOne({
//       where: { id: courseId },
//     });
//     if (!course) {
//       throw new NotFoundException(`Course with ID ${courseId} not found`);
//     }

//     const college = await this.collegeRepository.findOne({
//       where: { id: collegeId },
//     });

//     if (!college) {
//       throw new NotFoundException(`College with ID ${collegeId} not found`);
//     }

//     // 2. Fetch active global rules
//     const activeRuleSet = await this.globalRuleSetRepository.findOne({
//       where: { isActive: true },
//       relations: ['rules'],
//     });
//     const globalRules = activeRuleSet?.rules?.filter((r) => r.isActive) || [];

//     // 3. ENRICH CONTEXT with College metadata
//     // This allows JsonLogic rules (like district weightage) to evaluate accurately
//     const enrichedContext = {
//       ...context,
//       collegeId: college.id,
//       collegeDistrict: college.district,
//       isHomeDistrict:
//         context.district && college.district
//           ? context.district.trim().toLowerCase() === college.district.trim().toLowerCase()
//           : false,
//     };
//   }
}
