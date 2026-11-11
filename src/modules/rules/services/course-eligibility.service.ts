// import { Injectable } from '@nestjs/common';
// import { EligibilityRule } from '@/modules/courses/entities/course.entity';
// import { StudentAcademicProfileDto } from '@/modules/applicant/dto/academic-upload.dto';

// @Injectable()
// export class EligibilityRuleService {

//     async checkEligibility(
//     profile: StudentAcademicProfileDto,
//     rule: EligibilityRule,
//   ): Promise<boolean> {

//     if (!rule) return true;

//     const aggregatePercent = (profile.totalMarksObtained / profile.totalMaxMarks) * 100;

//     if (rule.minAggregatePercent) {
//       let require = rule.minAggregatePercent;
//       if (profile.category === 'SEBC') require -= 5;
//       const isExempted = ['SC', 'ST', 'PWBD'].includes(profile.category);
//       if (!isExempted && aggregatePercent < require) return false;
//     }

//     if (rule.allowedBoards?.length) {
//       if (!rule.allowedBoards.includes(profile.board)) return false;
//     }

//     // B. Non-commerce stream threshold for Commerce courses
//     if (profile.stream !== 'COMMERCE' && rule.nonCommerceMinPercent) {
//       if (aggregatePercent < rule.nonCommerceMinPercent) return false;
//     }

//     // C. Stream check
//     if (rule.requiredStreams?.length) {
//       if (!rule.requiredStreams.includes(profile.stream)) return false;
//     }

//     if (rule.requiredSubjects?.length) {
//       const studentSubjects = profile.subjects.map((s) =>
//         s.subjectName.toLocaleLowerCase(),
//       );

//       const hasSubject = rule.requiredSubjects.some((req: string) =>
//         studentSubjects.includes(req.toLocaleLowerCase()),
//       );

//       if (!hasSubject) return false;
//     }
//     return true;
//   }
// }
