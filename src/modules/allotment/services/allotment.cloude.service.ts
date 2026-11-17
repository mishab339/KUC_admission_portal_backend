// import {
//   AllotmentCourseSummary,
//   AllotmentEvent,
//   AllotmentOutcome,
//   AllotmentResult,
//   AllotmentRound,
//   RoundStatus,
//   StudentAction,
// } from '@/modules/allotment/entities/allotment.coulde.entity';
// import {
//   Allotment,
//   runAllotment,
//   verifyOutcome,
// } from '@/modules/allotment/jobs/allottment.cloude.engine';
// import { InjectQueue } from '@nestjs/bullmq';
// import {
//   BadRequestException,
//   ConflictException,
//   Injectable,
//   Logger,
// } from '@nestjs/common';
// import { InjectDataSource } from '@nestjs/typeorm';
// import { Queue } from 'bullmq';
// import { createHash } from 'crypto';
// import { DataSource, EntityManager } from 'typeorm';

// export const ALLOTMENT_QUEUE = 'allotment';
// const CHUNK = 2000;

// @Injectable()
// export class AllotmentRunService {
//   private readonly log = new Logger(AllotmentRunService.name);
//   constructor(
//     @InjectDataSource() private readonly ds: DataSource,
//     @InjectQueue(ALLOTMENT_QUEUE) private readonly queue: Queue,
//     private readonly loader: AllotmentInputLoader,
//   ) {}

//   async createRound(p: {
//     cycleCode: string;
//     roundNo: number;
//     rankListRunId: number;
//     actor: string;
//   }) {
//     return this.ds.transaction(async (m) => {
//       const round = await m.save(
//         m.create(AllotmentRound, {
//           cycleCode: p.cycleCode,
//           roundNo: p.roundNo,
//           rankListRunId: p.rankListRunId,
//           createdBy: p.actor,
//         }),
//       );
//       if (p.roundNo === 1) {
//         // ADAPT: your live vacancy matrix (college course x quota -> seats).
//         await m.query(
//           `INSERT INTO allotment_round_seat (roundId, collegeCourseId, quota, capacity)
//            SELECT ?, college_course_id, quota, seats FROM seat_matrix`,
//           [round.id],
//         );
//       } else {
//         // Previous capacity minus seats whose holders CONFIRMED. Seats of HOLD / REJECT /
//         // NO_RESPONSE students go back into the pool automatically.
//         const prev = await m.findOneOrFail(AllotmentRound, {
//           where: { cycleCode: p.cycleCode, roundNo: p.roundNo - 1 },
//         });

//         if (prev.status !== RoundStatus.CLOSED)
//           throw new ConflictException('Previous round must be CLOSED first');

//         await m.query(
//           `INSERT INTO allotment_round_seat (roundId, collegeCourseId, quota, capacity)
//            SELECT ?, s.collegeCourseId, s.quota, GREATEST(s.capacity - COALESCE(c.n, 0), 0)
//              FROM allotment_round_seat s
//              LEFT JOIN (SELECT collegeCourseId, quota, COUNT(*) n
//                           FROM allotment_result WHERE roundId = ? AND response = ?
//                          GROUP BY collegeCourseId, quota) c
//                     ON c.collegeCourseId = s.collegeCourseId AND c.quota = s.quota
//             WHERE s.roundId = ?`,
//           [round.id, prev.id, StudentAction.CONFIRM, prev.id],
//         );
//       }

//       await this.event(
//         m,
//         round.id,
//         null,
//         'ROUND_CREATED',
//         { roundNo: p.roundNo },
//         p.actor,
//       );
//       return round;
//     });
//   }

//   /** DRAFT -> LOCKED. After this, options, ranklist and seats must not change (enforce in their modules). */
//   async lockRound(roundId: number, actor: string) {
//     await this.transition(roundId, RoundStatus.DRAFT, RoundStatus.LOCKED);

//     const round = await this.ds
//       .getRepository(AllotmentRound)
//       .findOneByOrFail({ id: roundId });

//     const { inputHash } = await this.loader.load(round); // fingerprint of the frozen inputs

//     await this.ds
//       .getRepository(AllotmentRound)
//       .update({ id: roundId }, { inputHash });

//     await this.event(
//       this.ds.manager,
//       roundId,
//       null,
//       'ROUND_LOCKED',
//       { inputHash },
//       actor,
//     );
//   }

//   /** Enqueues the run. jobId = roundId makes a double click a no-op. */
//   async enqueueRun(roundId: number, actor: string) {
//     const round = await this.ds
//       .getRepository(AllotmentRound)
//       .findOneByOrFail({ id: roundId });

//     if (round.status !== RoundStatus.LOCKED)
//       throw new ConflictException(`Round is ${round.status}, expected LOCKED`);

//     await this.queue.add(
//       'run',
//       { roundId, actor },
//       { jobId: `run-${roundId}-v${round.version}`, attempts: 1 },
//     );
//   }

//   /** Executed by the worker. Safe to call twice: the status CAS lets only one caller proceed. */
//   async executeRun(roundId: number, actor: string) {
//     await this.transition(roundId, RoundStatus.LOCKED, RoundStatus.RUNNING);

//     const started = Date.now();
//     try {
//       const round = await this.ds
//         .getRepository(AllotmentRound)
//         .findOneByOrFail({ id: roundId });

//       const { input, inputHash } = await this.loader.load(round);

//       if (round.inputHash && round.inputHash !== inputHash) {
//         throw new Error(
//           'Inputs changed after the round was locked (hash mismatch)',
//         );
//       }

//       const output = runAllotment(input);
//       const violations = verifyOutcome(input, output);
//       if (violations.length)
//         throw new Error(
//           `Invariant violations: ${violations.slice(0, 10).join('; ')}`,
//         );

//       const held = new Map<number, number | null>(
//         input.applicants.map((a): [number, number | null] => [
//           a.applicationId,
//           a.heldCollegeCourseId,
//         ]),
//       );

//       const resultHash = createHash('sha256')
//         .update(
//           output.allotments
//             .map((a) => `${a.applicationId}:${a.collegeCourseId}:${a.quota}`)
//             .join('\n'),
//         )
//         .digest('hex');

//       await this.ds.transaction(async (m) => {
//         await m.delete(AllotmentResult, { roundId });
//         await m.delete(AllotmentCourseSummary, { roundId });

//         for (const rows of chunks(output.allotments, CHUNK)) {
//           await m.insert(
//             AllotmentResult,
//             rows.map((a) =>
//               this.toResult(roundId, a, held.get(a.applicationId) ?? null),
//             ),
//           );
//         }

//         for (const rows of chunks(output.summaries, CHUNK)) {
//           await m.insert(
//             AllotmentCourseSummary,
//             rows.map((s) => ({ roundId, ...s })),
//           );
//         }

//         await m.update(
//           AllotmentRound,
//           { id: roundId },
//           {
//             inputHash,
//             resultHash,
//             status: RoundStatus.COMPUTED,
//             failureReason: null,
//             stats: {
//               ...output.stats,
//               applicants: input.applicants.length,
//               allotted: output.allotments.length,
//               unAllotted: output.unAllotted.length,
//               ms: Date.now() - started,
//             },
//           },
//         );
//         await this.event(
//           m,
//           roundId,
//           null,
//           'ROUND_COMPUTED',
//           { resultHash, inputHash },
//           actor,
//         );
//       });
//       this.log.log(`Round ${roundId} computed in ${Date.now() - started} ms`);
//     } catch (err) {
//       const reason = err instanceof Error ? err.message : String(err);
//       await this.ds
//         .getRepository(AllotmentRound)
//         .update(
//           { id: roundId },
//           { status: RoundStatus.FAILED, failureReason: reason },
//         );
//       await this.event(
//         this.ds.manager,
//         roundId,
//         null,
//         'ROUND_FAILED',
//         { reason },
//         actor,
//       );
//       throw err;
//     }
//   }

//   /** Admin re-run of a COMPUTED or FAILED round that was never published. */
//   async resetToLocked(roundId: number, actor: string) {
//     const r = await this.ds
//       .getRepository(AllotmentRound)
//       .update(
//         { id: roundId, status: RoundStatus.COMPUTED },
//         { status: RoundStatus.LOCKED },
//       );
//     if (!r.affected) {
//       await this.transition(roundId, RoundStatus.FAILED, RoundStatus.LOCKED);
//     }
//     await this.event(
//       this.ds.manager,
//       roundId,
//       null,
//       'ROUND_RESET',
//       null,
//       actor,
//     );
//   }

//   /** COMPUTED -> PUBLISHED. Four-eyes: the publisher must not be the creator. */
//   async publish(
//     roundId: number,
//     actor: string,
//     window: { opensAt: Date; closesAt: Date },
//   ) {
//     if (window.closesAt <= window.opensAt)
//       throw new BadRequestException('Response window is empty');
//     await this.ds.transaction(async (m) => {
//       const round = await m.findOneOrFail(AllotmentRound, {
//         where: { id: roundId },
//       });

//       if (round.createdBy === actor)
//         throw new BadRequestException(
//           'Publisher must differ from the round creator',
//         );

//       const res = await m.update(
//         AllotmentRound,
//         { id: roundId, status: RoundStatus.COMPUTED },
//         {
//           status: RoundStatus.PUBLISHED,
//           publishedBy: actor,
//           responseOpensAt: window.opensAt,
//           responseClosesAt: window.closesAt,
//         },
//       );

//       if (!res.affected)
//         throw new ConflictException(
//           `Round is ${round.status}, expected COMPUTED`,
//         );

//       // ADAPT: mirror the outcome onto your ranklist status columns (is_allotted etc.).
//       await m.query(
//         `UPDATE rank_list_entry SET is_allotted = 0 WHERE application_id IN
//                        (SELECT applicationId FROM allotment_result WHERE roundId = ?)`,
//         [roundId],
//       );

//       await m.query(
//         `UPDATE rank_list_entry e JOIN allotment_result r
//                 ON r.applicationId = e.application_id AND r.collegeCourseId = e.college_course_id
//             SET e.is_allotted = 1 WHERE r.roundId = ?`,
//         [roundId],
//       );

//       // Outbox row: the notification worker sends SMS/email per application from these.
//       await m.query(
//         `INSERT INTO allotment_event (roundId, applicationId, type, actor, createdAt)
//          SELECT roundId, applicationId, 'ALLOTMENT_PUBLISHED', ?, NOW() FROM allotment_result WHERE roundId = ?`,
//         [actor, roundId],
//       );

//       await this.event(m, roundId, null, 'ROUND_PUBLISHED', null, actor);
//     });
//   }

//   private event(
//     m: EntityManager,
//     roundId: number,
//     applicationId: number | null,
//     type: string,
//     payload: Record<string, unknown> | null,
//     actor: string | null,
//   ) {
//     return m.insert(AllotmentEvent, {
//       roundId,
//       applicationId,
//       type,
//       payload: payload as any,
//       actor,
//     });
//   }

//   /** Compare-and-set on status: the only way a state change happens. */
//   private async transition(
//     roundId: number,
//     from: RoundStatus,
//     to: RoundStatus,
//   ) {
//     const res = await this.ds
//       .getRepository(AllotmentRound)
//       .update({ id: roundId, status: from }, { status: to });
//     if (!res.affected)
//       throw new ConflictException(`Round ${roundId} is not in state ${from}`);
//   }

//   private toResult(roundId: number, a: Allotment, heldCc: number | null) {
//     const outcome =
//       heldCc === null
//         ? AllotmentOutcome.NEW
//         : heldCc === a.collegeCourseId
//           ? AllotmentOutcome.RETAINED
//           : AllotmentOutcome.UPGRADED;
//     return { roundId, ...a, outcome, response: StudentAction.PENDING };
//   }
// }

// function* chunks<T>(rows: T[], size: number) {
//   for (let i = 0; i < rows.length; i += size) yield rows.slice(i, i + size);
// }
