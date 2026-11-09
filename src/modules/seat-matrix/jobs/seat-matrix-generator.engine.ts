// import {
//   CollegeSeatRuleConfig,
//   QuotaRule,
// } from '@/modules/seat-matrix/config/seat-allocation-rule.config';
// import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';

// export interface CalculatedSeatItem {
//   quotaCategory: SeatQuotaCategory;
//   percentage: number;
//   allocatedSeats: number;
//   isSupernumerary: boolean;
//   isCapSeat: boolean;
// }

// export interface GeneratedSeatMatrixResult {
//   sanctionedIntake: number;
//   totalCapSeats: number;
//   totalNonCapSeats: number;
//   totalSupernumerarySeats: number;
//   items: CalculatedSeatItem[];
// }

// export class SeatMatrixEngine {
//   public static generateMatrix(
//     sanctionedIntake: number,
//     ruleConfig: CollegeSeatRuleConfig,
//   ): GeneratedSeatMatrixResult {
//     if (sanctionedIntake <= 0) {
//       throw new Error('Sanctioned intake must be greater than zero');
//     }

//     // 1. Calculate Regular Quota Seats (Must sum EXACTLY to sanctionedIntake)
//     const regularItems = this.distributeByLargestRemainder(
//       sanctionedIntake,
//       ruleConfig.regularQuotas,
//     );

//     // 2. Calculate Supernumerary Seats (Over and above sanctioned intake)
//     const supernumeraryItems: CalculatedSeatItem[] = [];
//     let supernumeraryTotal = 0;

//     for (const superRule of ruleConfig.supernumeraryQuotas) {
//       let allocated = 0;
//       let percentage = 0;

//       if (superRule.type === 'FIXED') {
//         allocated = superRule.value;
//       } else {
//         percentage = superRule.value;
//         allocated = Math.round((sanctionedIntake * superRule.value) / 100);
//       }
//       supernumeraryTotal += allocated;

//       supernumeraryItems.push({
//         quotaCategory: superRule.quota,
//         percentage,
//         allocatedSeats: allocated,
//         isSupernumerary: true,
//         isCapSeat: true,
//       });
//     }

//     const allItems: CalculatedSeatItem[] = [
//       ...regularItems,
//       ...supernumeraryItems,
//     ];

//     const totalCapSeats = allItems
//       .filter((i) => i.isCapSeat && !i.isSupernumerary)
//       .reduce((sum, i) => sum + i.allocatedSeats, 0);

//     const totalNonCapSeats = allItems
//       .filter((i) => !i.isCapSeat && !i.isSupernumerary)
//       .reduce((sum, i) => sum + i.allocatedSeats, 0);

//     return {
//       sanctionedIntake,
//       totalCapSeats,
//       totalNonCapSeats,
//       totalSupernumerarySeats: supernumeraryTotal,
//       items: allItems,
//     };
//   }

//   private static distributeByLargestRemainder(
//     totalSeats: number,
//     quotas: QuotaRule[],
//   ): CalculatedSeatItem[] {
//     interface IntermediateBucket {
//       rule: QuotaRule;
//       exactSeats: number;
//       integerSeats: number;
//       remainder: number;
//     }

//     const buckets: IntermediateBucket[] = quotas.map((q) => {
//       const exact = (totalSeats * q.percentage) / 100.0;
//       const integerPart = Math.floor(exact);

//       return {
//         rule: q,
//         exactSeats: exact,
//         integerSeats: integerPart,
//         remainder: exact - integerPart,
//       };
//     });

//     const allocatedSum = buckets.reduce((acc, b) => acc + b.integerSeats, 0);

//     let remainingSeatsToDistribute = totalSeats - allocatedSum;

//     buckets.sort((a, b) => b.remainder - a.remainder);

//     let idx = 0;

//     while (remainingSeatsToDistribute > 0 && idx < buckets.length) {
//       buckets[idx].integerSeats += 1;
//       remainingSeatsToDistribute--;
//       idx++;
//     }

//     return buckets.map((b) => ({
//       quotaCategory: b.rule.quota,
//       percentage: b.rule.percentage,
//       allocatedSeats: b.integerSeats,
//       isSupernumerary: false,
//       isCapSeat: b.rule.isCapSeat,
//     }));
//   }
// }
