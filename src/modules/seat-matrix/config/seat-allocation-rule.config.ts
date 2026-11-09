// import { CollegeCategory } from '@/modules/colleges/enums/college-category.enum';
// import { CollegeCommunityCategory } from '@/modules/colleges/enums/college-community-category.enum';
// import { SeatQuotaCategory } from '@/modules/seat-matrix/enums/seat-matrix.enum';

// export interface QuotaRule {
//   quota: SeatQuotaCategory;
//   percentage: number; // Percentage of the base pool (0-100)
//   isCapSeat: boolean; // Filled by University via CAP?
//   isSupernumerary?: boolean;
// }

// export interface CollegeSeatRuleConfig {
//   regularQuotas: QuotaRule[];
//   supernumeraryQuotas: {
//     quota: SeatQuotaCategory;
//     type: 'FIXED' | 'PERCENTAGE';
//     value: number; // seat count or %
//   }[];
// }

// /**
//  * Standard Supernumerary rules (Clauses 4.1.2 - 4.1.5)
//  */
// const BASE_SUPERNUMERARY_RULES = [
//   { quota: SeatQuotaCategory.PWBD, type: 'PERCENTAGE' as const, value: 5 }, // 5% over & above
//   { quota: SeatQuotaCategory.TRANSGENDER, type: 'FIXED' as const, value: 2 }, // 2 seats
//   { quota: SeatQuotaCategory.SPORTS, type: 'FIXED' as const, value: 2 }, // 2 seats
// ];

// export function resolveSeatRule(
//   collegeCategory: CollegeCategory,
//   communityCategory: CollegeCommunityCategory,
//   districtName: string | number,
//   isUnaidedCourse: boolean = false,
// ): CollegeSeatRuleConfig {
//   const isWayanad = String(districtName).toLowerCase().includes('wayanad');

//   if (
//     isUnaidedCourse ||
//     collegeCategory === CollegeCategory.SELF_FINANCE ||
//     collegeCategory === CollegeCategory.GOVT_EDUCATIONAL_INSTITUTION
//   ) {
//     return {
//       regularQuotas: [
//         // 50% Merit Quota broken down as per page 7
//         {
//           quota: SeatQuotaCategory.OPEN_MERIT,
//           percentage: 32.5,
//           isCapSeat: true,
//         }, // 65% of 50%
//         {
//           quota: SeatQuotaCategory.SCHEDULED_CASTE,
//           percentage: 4.0,
//           isCapSeat: true,
//         }, // 8% of 50%
//         {
//           quota: SeatQuotaCategory.SCHEDULED_TRIBE,
//           percentage: 1.0,
//           isCapSeat: true,
//         }, // 2% of 50%
//         { quota: SeatQuotaCategory.SEBC_ETB, percentage: 4.5, isCapSeat: true }, // 9% of 50%
//         { quota: SeatQuotaCategory.SEBC_MU, percentage: 4.0, isCapSeat: true }, // 8% of 50%
//         { quota: SeatQuotaCategory.SEBC_LC, percentage: 1.0, isCapSeat: true }, // 2% of 50%
//         { quota: SeatQuotaCategory.SEBC_OBX, percentage: 0.5, isCapSeat: true }, // 1% of 50%
//         { quota: SeatQuotaCategory.SEBC_OBH, percentage: 2.5, isCapSeat: true }, // 5% of 50%
//         // 50% Management Quota
//         {
//           quota: SeatQuotaCategory.MANAGEMENT_QUOTA,
//           percentage: 50.0,
//           isCapSeat: false,
//         },
//       ],
//       supernumeraryQuotas: [
//         ...BASE_SUPERNUMERARY_RULES,
//         { quota: SeatQuotaCategory.EWS, type: 'PERCENTAGE', value: 10 }, // 10% over & above for non-minority
//       ],
//     };
//   }

//   if (collegeCategory == CollegeCategory.GOVERNMENT) {
//     const scPercent = isWayanad ? 5.0 : 15.0;
//     const stPercent = isWayanad ? 15.0 : 5.0;

//     return {
//       regularQuotas: [
//         {
//           quota: SeatQuotaCategory.OPEN_MERIT,
//           percentage: 60.0,
//           isCapSeat: true,
//         },
//         { quota: SeatQuotaCategory.SEBC_ETB, percentage: 8.0, isCapSeat: true },
//         { quota: SeatQuotaCategory.SEBC_MU, percentage: 7.0, isCapSeat: true },
//         { quota: SeatQuotaCategory.SEBC_LC, percentage: 1.0, isCapSeat: true },
//         { quota: SeatQuotaCategory.SEBC_OBX, percentage: 1.0, isCapSeat: true },
//         { quota: SeatQuotaCategory.SEBC_OBH, percentage: 3.0, isCapSeat: true },
//         {
//           quota: SeatQuotaCategory.SCHEDULED_CASTE,
//           percentage: scPercent,
//           isCapSeat: true,
//         },
//         {
//           quota: SeatQuotaCategory.SCHEDULED_TRIBE,
//           percentage: stPercent,
//           isCapSeat: true,
//         },
//       ],
//       supernumeraryQuotas: [
//         ...BASE_SUPERNUMERARY_RULES,
//         { quota: SeatQuotaCategory.CHILDRENS_HOME, type: 'FIXED', value: 1 },
//         { quota: SeatQuotaCategory.EWS, type: 'PERCENTAGE', value: 10 }, // Clause 4.1.1 (IV) & Page 8
//       ],
//     };
//   }

//   // 3. Aided Colleges (Page 7)
//   const scPercent = isWayanad ? 5.0 : 15.0;
//   const stPercent = isWayanad ? 15.0 : 5.0;

//   const isMinority =
//     communityCategory === CollegeCommunityCategory.FORWARD_MINORITY ||
//     communityCategory === CollegeCommunityCategory.BACKWARD_MINORITY;

//   let openPercent = 50.0;
//   let communityPercent = 10.0;

//   if (
//     communityCategory === CollegeCommunityCategory.BACKWARD_COMMUNITY ||
//     communityCategory === CollegeCommunityCategory.BACKWARD_MINORITY
//   ) {
//     openPercent = 40.0;
//     communityPercent = 20.0;
//   } else if (communityCategory === CollegeCommunityCategory.OTHERS) {
//     openPercent = 60.0;
//     communityPercent = 0.0;
//   }

//   const regularQuotas: QuotaRule[] = [
//     {
//       quota: SeatQuotaCategory.OPEN_MERIT,
//       percentage: openPercent,
//       isCapSeat: true,
//     },
//     {
//       quota: SeatQuotaCategory.SCHEDULED_CASTE,
//       percentage: scPercent,
//       isCapSeat: true,
//     },
//     {
//       quota: SeatQuotaCategory.SCHEDULED_TRIBE,
//       percentage: stPercent,
//       isCapSeat: true,
//     },
//     {
//       quota: SeatQuotaCategory.MANAGEMENT_QUOTA,
//       percentage: 20.0,
//       isCapSeat: false,
//     },
//   ];

//   if (communityPercent > 0) {
//     regularQuotas.push({
//       quota: SeatQuotaCategory.COMMUNITY_QUOTA,
//       percentage: communityPercent,
//       isCapSeat: false, // In Aided colleges, filled by College Management on merit (Page 7)
//     });
//   }

//   const supernumeraries = [
//     ...BASE_SUPERNUMERARY_RULES,
//     {
//       quota: SeatQuotaCategory.CHILDRENS_HOME,
//       type: 'FIXED' as const,
//       value: 1,
//     },
//   ];

//   if (!isMinority) {
//     supernumeraries.push({
//       quota: SeatQuotaCategory.EWS,
//       type: 'PERCENTAGE',
//       value: 10,
//     });
//   }

//   return {
//     regularQuotas,
//     supernumeraryQuotas: supernumeraries,
//   };
// }
