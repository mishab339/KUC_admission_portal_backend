import { Nominee } from '@/modules/nominee/entities/nominee.entity';
import { BadRequestException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  ApplicantProfile,
  SubmissionStatus,
} from '@/modules/applicant/entities/applicant-profile.entity';
import {
  ApplicantReservation,
  normalizedCreamyLayer,
} from '../entities/applicant-reservation.entity';
import { Caste } from '../entities/caste.entity';
import { Religion } from '../entities/religion.entity';
type ReservationClaim = Pick<
  ApplicantReservation,
  | 'casteId'
  | 'categoryId'
  | 'religionId'
  | 'creamyLayerCategory'
  | 'isEws'
  | 'isOec'
  | 'isEligibleForCommunityReservation'
> & { nomineeTypeId?: string | null; legacyNomineeTypeId?: number | null };

// Annexure II(c), using the spellings in the caste register. GENERAL also contains OEC records.
const eligibleOecCommunities = new Set(
  [
    'Allar(Alan)',
    'Chingathan',
    'Irivavan',
    'Kalanadi',
    'Kundu- Vadiyan',
    'Kunnuvarmannadi',
    'Kunuvarmanadi',
    'Malamuthan',
    'Malamuttan',
    'Malayalar',
    'Panimalayan',
    'Pathiyan (other than Dhobies)',
    'Chakkamar',
    'Madiga',
    'Kudumbi',
    'Dheevara',
    'Dheevaran',
    'Arayan',
    'Valan',
    'Nulayan',
    'Mukkuvan',
    'Arayavathi',
    'Valanchiyar',
    'Paniyakal',
    'Mokaya',
    'Bovi',
    'Mogayar',
    'Magayar',
    'Mogaveerar',
    'Scheduled Caste converted to Christianity',
    'Converts from Scheduled Castes to Christianity',
    'Kusavan',
    'Kulalan',
    'Kumbharan',
    'Velaan',
    'Velaar',
    'Odan',
    'Andhra Nair',
    'Andhuru Nair',
    'Pulaya Vettuvan(Except Kochi State)',
  ].map((name) => name.toUpperCase()),
);

export function isOecCommunity(name: string, districtName?: string) {
  const community = name.trim().toUpperCase();
  const district = districtName?.trim().toUpperCase();
  if (
    community === 'MALAYAN' ||
    community ===
      'KONGA-MALAYAN(KASARAGOD, KANNUR,WAYANAD & KOZHIKODE DISTRICTS)'
  )
    return (
      !!district &&
      ['KASARAGOD', 'KANNUR', 'WAYANAD', 'KOZHIKODE'].includes(district)
    );
  if (community === 'MALAVETTUVAR (EXCEPT KASARAGOD & KANNUR DISTRICTS)')
    return !!district && !['KASARAGOD', 'KANNUR'].includes(district);
  return eligibleOecCommunities.has(community);
}

export function eligibleForCommunityClaim(
  claim: ApplicantReservation,
  profile: ApplicantProfile,
) {
  return (
    profile?.isKeralite === true &&
    !claim.isCategoryClaimRejected &&
    claim.category?.isActive &&
    claim.caste?.isActive &&
    claim.religion?.isActive &&
    claim.caste.categoryId === claim.categoryId &&
    (claim.caste.religionId == null ||
      claim.caste.religionId === claim.religionId) &&
    (claim.category.religionId == null ||
      claim.category.religionId === claim.religionId)
  );
}

export async function validateReservation(
  manager: EntityManager,
  applicationId: string,
  claim: ReservationClaim,
) {
  if (claim.legacyNomineeTypeId != null && !claim.nomineeTypeId)
    throw new BadRequestException('Review the previous nomination and select a valid nominee or clear the claim');
  if (claim.nomineeTypeId != null &&
      !await manager.existsBy(Nominee, { id: claim.nomineeTypeId, isActive: true }))
    throw new BadRequestException('Select an active nominee');

  const profile = await manager.findOne(ApplicantProfile, {
    where: { applicationId },
    relations: { district: true },
  });
  if (
    !profile ||
    ![SubmissionStatus.SUBMITTED, SubmissionStatus.LOCKED].includes(
      profile.submissionStatus,
    ) ||
    typeof profile.isKeralite !== 'boolean'
  )
    throw new BadRequestException(
      'Submit personal details and declare nativity before claiming reservation',
    );
  const caste = await manager.findOne(Caste, {
    where: { id: claim.casteId, isActive: true },
    relations: { category: true },
  });
  if (!caste?.category?.isActive || caste.categoryId !== claim.categoryId)
    throw new BadRequestException(
      'Select an active caste belonging to the selected category',
    );
  if (
    (caste.religionId != null && caste.religionId !== claim.religionId) ||
    (caste.category.religionId != null &&
      caste.category.religionId !== claim.religionId) ||
    !(await manager.existsBy(Religion, {
      id: claim.religionId,
      isActive: true,
    }))
  )
    throw new BadRequestException(
      'Check the selected religion, caste and category',
    );
  const layer = normalizedCreamyLayer(claim.creamyLayerCategory);
  const category = caste.category.code;
  const isSebc = category === 'SEBC' || category.startsWith('SEBC_');
  if (
    !['creamy', 'non_creamy', 'not_applicable'].includes(layer) ||
    (isSebc && profile.isKeralite && layer === 'not_applicable')
  )
    throw new BadRequestException(
      'Specify creamy or non-creamy layer for SEBC',
    );
  if (
    !profile.isKeralite &&
    (claim.isEws || claim.isEligibleForCommunityReservation || claim.isOec)
  )
    throw new BadRequestException(
      'EWS, community and OEC seat claims require Keralite nativity',
    );
  if (
    claim.isEws &&
    (category !== 'GENERAL' ||
      claim.isOec ||
      !['GENERAL', 'OTHER'].includes(caste.name.trim().toUpperCase()))
  )
    throw new BadRequestException(
      'EWS requires an eligible General category community',
    );
  if (
    claim.isOec &&
    !isOecCommunity(caste.name, profile.district?.districtName)
  )
    throw new BadRequestException(
      'Selected community is not eligible for OEC under Annexure II(c)',
    );
}
