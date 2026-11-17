// import {
//   AllotmentEvent,
//   AllotmentResult,
//   AllotmentRound,
//   RoundStatus,
//   StudentAction,
// } from '@/modules/allotment/entities/allotment.coulde.entity';
// import {
//   BadRequestException,
//   ConflictException,
//   Inject,
//   Injectable,
// } from '@nestjs/common';
// import { InjectDataSource } from '@nestjs/typeorm';
// import { DataSource } from 'typeorm';

// /** Implement with your payment module: true only after the admission fee is verified. */
// export interface AdmissionFeeVerifier {
//   isFeePaid(applicationId: number, allotmentResultId: number): Promise<boolean>;
// }

// export const ADMISSION_FEE_VERIFIER = Symbol('ADMISSION_FEE_VERIFIER');

// @Injectable()
// export class AllotmentResponseService {
//   constructor(
//     @InjectDataSource() private readonly ds: DataSource,
//     @Inject(ADMISSION_FEE_VERIFIER) private readonly fees: AdmissionFeeVerifier,
//   ) {}

//   /**
//    * A student answers their allotment. The row is locked FOR UPDATE so two taps
//    * or two devices cannot race, and the answer can change until the window
//    * closes, except CONFIRM which is final.
//    */

//   async respond(roundId: number, applicationId: number, action: StudentAction) {
//     if (
//       action === StudentAction.PENDING ||
//       action === StudentAction.NO_RESPONSE
//     ) {
//       throw new BadRequestException('Invalid action');
//     }

//     return this.ds.transaction(async (m) => {
//       const round = await m.findOneOrFail(AllotmentRound, {
//         where: { id: roundId },
//       });
//       const now = new Date();

//       if (
//         round.status !== RoundStatus.PUBLISHED ||
//         !round.responseOpensAt ||
//         !round.responseClosesAt ||
//         now < round.responseOpensAt ||
//         now > round.responseClosesAt
//       ) {
//         throw new ConflictException('Response window is not open');
//       }

//       const result = await m.findOne(AllotmentResult, {
//         where: { roundId, applicationId },
//         lock: { mode: 'pessimistic_write' },
//       });

//       if (!result) throw new BadRequestException('No allotment in this round');
//       if (result.response === StudentAction.CONFIRM)
//         throw new ConflictException('Already confirmed');

//       if (action === StudentAction.HOLD && result.optionPriority === 1) {
//         throw new BadRequestException(
//           'Nothing better to wait for: the first option is allotted',
//         );
//       }

//       if (
//         action === StudentAction.CONFIRM &&
//         !(await this.fees.isFeePaid(applicationId, result.id))
//       ) {
//         throw new BadRequestException('Admission fee not verified');
//       }

//       result.response = action;
//       result.respondedAt = now;
//       await m.save(result);

//       // ADAPT: hold_college / hold_course live on your ranklist entry.
//       await m.query(
//         `UPDATE rank_list_entry SET hold_college = ?, hold_course = ?
//           WHERE application_id = ? AND college_course_id = ?`,
//         action === StudentAction.HOLD
//           ? [
//               result.collegeCourseId,
//               result.collegeCourseId,
//               applicationId,
//               result.collegeCourseId,
//             ]
//           : [null, null, applicationId, result.collegeCourseId],
//       );

//       await m.insert(AllotmentEvent, {
//         roundId,
//         applicationId,
//         type: `STUDENT_${action}`,
//         payload: { collegeCourseId: result.collegeCourseId },
//         actor: `student:${applicationId}`,
//       });

//       return result;
//     });
//   }

//   /**
//    * Run by a delayed job at responseClosesAt (and callable by admins).
//    * Silence means NO_RESPONSE, which forfeits the seat, and the seat returns
//    * to the pool of the next round.
//    */
//   async closeRound(roundId: number, actor: string) {
//     await this.ds.transaction(async (m) => {
//       const round = await m.findOneOrFail(AllotmentRound, {
//         where: { id: roundId },
//         lock: { mode: 'pessimistic_write' },
//       });

//       if (round.status !== RoundStatus.PUBLISHED)
//         throw new ConflictException(`Round is ${round.status}`);

//       if (round.responseClosesAt && new Date() < round.responseClosesAt) {
//         throw new ConflictException('Response window is still open');
//       }
//     });
//   }
// }
