import { Brackets, In, type EntityManager } from 'typeorm';
import { ConflictException } from '@nestjs/common';
import { CorrectionRequest } from '@/modules/correction/entities/correction-request.entity';
import { OptionChangeRequest } from '@/modules/correction/entities/option-correction-request.entity';
import { CorrectionRequestStatus } from '@/modules/correction/enums/correction-request.enum';
import { OptionRequestStatus } from '@/modules/correction/enums/option-correction-request.enum';
import { ApplicationStatus } from '@/modules/applications/enum/application-status.enum';
import { ApplicantIndex } from '@/modules/indexMarks/entities/indexMark.entity';
import { ApplicantOption } from '@/modules/applicant-option/entities/applicant-option.entity';
import { IndexComputationStatus } from '@/modules/indexMarks/enums/index.enum';

export async function checkPendingCorrections(manager: EntityManager) {
  const pendingCorrection = await manager.findOne(CorrectionRequest, {
    select: { applicationId: true },
    where: {
      status: In([
        CorrectionRequestStatus.SUBMITTED,
        CorrectionRequestStatus.UNDER_REVIEW,
      ]),
    },
  });

  if (pendingCorrection) {
    throw new ConflictException(
      `Resolve pending corrections before generating rank lists. Application ${pendingCorrection.applicationId}`,
    );
  }

  const pendingOptionChange = await manager.findOne(OptionChangeRequest, {
    select: { applicationId: true },
    where: {
      status: In([
        OptionRequestStatus.PENDING_ADMIN_APPROVAL,
        OptionRequestStatus.UNLOCKED_FOR_EDIT,
      ]),
    },
  });

  if (pendingOptionChange) {
    throw new ConflictException(
      `Resolve pending corrections before generating rank lists. Application ${pendingOptionChange.applicationId}`,
    );
  }
}

// const submittedOptions = `
//     FROM applicant_options choice
//     JOIN applications application ON application.id = choice.application_id
//     LEFT JOIN applicant_indices score ON score.applicant_option_id = choice.id`;

// const submittedFilter = `
//     WHERE choice.college_course_id = ? AND choice.is_active = 1 AND choice.deleted_at IS NULL
//       AND application.status IN ('1','2','SUBMITTED','VERIFIED')
//       AND application.is_locked = 1 AND application.is_application_fee_paid = 1
//       AND application.submitted_at IS NOT NULL`;

export async function checkCompletedIndices(
  manager: EntityManager,
  collegeCourseId: string,
): Promise<void> {
  const missing = await manager
    .createQueryBuilder(ApplicantOption, 'choice')
    .select('choice.applicationId', 'applicationId')
    .innerJoin('choice.application', 'application')
    .leftJoin(ApplicantIndex, 'score', 'score.applicantOptionId = choice.id')
    .where('choice.collegeCourseId = :collegeCourseId', { collegeCourseId })
    .andWhere('choice.isActive = :isActive', { isActive: true })
    .andWhere('choice.deletedAt IS NULL')
    .andWhere('application.status IN (:...statuses)', {
      statuses: [ApplicationStatus.SUBMITTED, ApplicationStatus.VERIFIED],
    })
    .andWhere('application.isLocked = :isLocked', { isLocked: true })
    .andWhere('application.isApplicationFeePaid = :isPaid', { isPaid: true })
    .andWhere('application.submittedAt IS NOT NULL')
    .andWhere(
      new Brackets((qb) => {
        qb.where('score.status IS NULL')
          .orWhere('score.status <> :computedStatus', {
            computedStatus: IndexComputationStatus.COMPUTED,
          })
          .orWhere(
            '(score.isEligible = :isEligible AND score.totalIndex IS NULL)',
            { isEligible: true },
          );
      }),
    )
    .limit(1)
    .getRawOne<{ applicationId: string }>();

  if (missing) {
    throw new ConflictException(
      `Compute all applicant indices before generating rank lists. Application ${missing.applicationId}`,
    );
  }
}

// // Section 7.3. The English mark must be on the same scale for every board.
// const candidates = `
//     SELECT choice.application_id, choice.college_course_id, choice.priority_number AS preference_no,
//       score.total_index AS index_total, COALESCE(score.subject_mark,0) AS subject_mark,
//       profile.date_of_birth AS dob, profile.full_name AS student_name, profile.gender,
//       COALESCE(profile.is_keralite,0) AS keralite, reservation.is_pwbd AS pwd_status,
//       reservation.is_ews AS ews_status, category.id AS reservation_category_id,
//       CAST((SELECT CAST(marks.obtained_marks AS DOUBLE) * 200 / NULLIF(marks.max_marks,0)
//        FROM applicant_subject_marks marks
//        JOIN section_subject slot ON slot.id = marks.section_subject_id
//        JOIN subjects subject ON subject.id = slot.subject_id
//        JOIN board_section boardSection ON boardSection.id = slot.board_section_id
//        JOIN section subjectSection ON subjectSection.id = boardSection.section_id
//        WHERE marks.academic_summary_id = academic.id AND boardSection.is_active = 1
//          AND COALESCE(subject.equivalent_code, subject.subject_code) = 'ENG'
//        ORDER BY subjectSection.code LIKE 'ELECTIVE%' ASC
//        LIMIT 1) AS DECIMAL(16,10)) AS english_mark
//     ${submittedOptions}
//     LEFT JOIN applicant_profile profile ON profile.application_id = application.id
//     LEFT JOIN applicant_academic academic ON academic.application_id = application.id AND academic.level_type = '12TH'
//     LEFT JOIN applicant_reservation reservation ON reservation.application_id = application.id
//     LEFT JOIN reservation_categories category ON category.id = reservation.category_id AND category.is_active = 1
//     ${submittedFilter}
//       AND score.status = 'computed' AND score.is_eligible = 1`;

// const meritOrder =
//   'index_total DESC, subject_mark DESC, english_mark DESC, dob ASC';
// const commonFields = `college_course_id, application_id, preference_no, index_total,
//   subject_mark, english_mark, dob, student_name, gender, reservation_category_id`;

// Use the same category for generation and validation without changing the student's profile.
const reservationJoins = `
  LEFT JOIN religions religion ON religion.id = reservation.religion_id AND religion.is_active = 1
  LEFT JOIN castes caste ON caste.id = reservation.caste_id AND caste.is_active = 1
    AND caste.category_id = reservation.category_id
    AND (caste.religion_id IS NULL OR caste.religion_id = religion.id)
  LEFT JOIN reservation_categories claimed ON claimed.id = reservation.category_id
    AND claimed.is_active = 1
    AND (claimed.religion_id IS NULL OR claimed.religion_id = religion.id)
  LEFT JOIN reservation_categories category ON category.is_active = 1 AND category.code =
    CASE WHEN profile.is_keralite = 1 AND reservation.is_category_claim_rejected = 0
      AND religion.id IS NOT NULL AND caste.id IS NOT NULL
      AND (SUBSTR(claimed.code, 1, 4) <> 'SEBC' OR
        LOWER(REPLACE(REPLACE(TRIM(reservation.creamy_layer_category), '-', '_'), ' ', '_'))
          IN ('non_creamy', 'non_creamy_layer'))
    THEN claimed.code ELSE 'GENERAL' END`;

const reservedSeatFlags = `
  CASE WHEN profile.is_keralite = 1 THEN reservation.is_pwbd ELSE 0 END AS pwd_status,
  CASE WHEN profile.is_keralite = 1 AND reservation.is_ews = 1 AND reservation.is_oec = 0
    AND reservation.is_category_claim_rejected = 0 AND claimed.code = 'GENERAL'
    AND religion.id IS NOT NULL AND UPPER(TRIM(caste.name)) IN ('GENERAL', 'OTHER')
    THEN 1 ELSE 0 END AS ews_status`;

export async function saveRankings(
  manager: EntityManager,
  collegeCourseId: string,
  runId: string,
): Promise<{ totalCandidates: number; unresolvedTies: number }> {
  // 1. Populate general_rank_list reading english_mark directly from applicant_academic
  await manager.query(
    `
    INSERT INTO general_rank_list (
      id,
      rank_list_run_id,
      rank_general,
      college_course_id,
      application_id,
      preference_no,
      index_total,
      subject_mark,
      english_mark,
      dob,
      student_name,
      gender,
      reservation_category_id,
      pwd_status,
      ews_status,
      keralite
    )
    SELECT
      UUID(),
      ?,
      RANK() OVER (
        ORDER BY index_total DESC, 
        subject_mark DESC, 
        english_mark DESC, 
        dob ASC, 
        application_number ASC
      ),
      college_course_id,
      application_id,
      preference_no,
      index_total,
      subject_mark,
      english_mark,
      dob,
      student_name,
      gender,
      reservation_category_id,
      pwd_status,
      ews_status,
      keralite
    FROM (
      SELECT
        choice.application_id,
        application.application_no AS application_number,
        choice.college_course_id,
        choice.priority_number AS preference_no,
        score.total_index AS index_total,
        COALESCE(score.subject_mark, 0) AS subject_mark,
        COALESCE(academic.english_mark, 0) AS english_mark,
        profile.date_of_birth AS dob,
        profile.full_name AS student_name,
        profile.gender,
        COALESCE(profile.is_keralite, 0) AS keralite,
        ${reservedSeatFlags},
        category.id AS reservation_category_id
      FROM applicant_options choice
      JOIN applications application ON application.id = choice.application_id
      LEFT JOIN applicant_indices score ON score.applicant_option_id = choice.id
      LEFT JOIN applicant_profile profile ON profile.application_id = application.id
      LEFT JOIN applicant_academic academic
        ON academic.application_id = application.id
        AND academic.level_type = '12TH'
      LEFT JOIN applicant_reservation reservation ON reservation.application_id = application.id
      ${reservationJoins}
      WHERE choice.college_course_id = ?
        AND choice.is_active = 1
        AND choice.deleted_at IS NULL
        AND application.status IN ('1', '2', 'SUBMITTED', 'VERIFIED')
        AND application.is_locked = 1
        AND application.is_application_fee_paid = 1
        AND application.submitted_at IS NOT NULL
        AND score.status = 'computed'
        AND score.is_eligible = 1
    ) AS eligible
    `,
    [runId, collegeCourseId],
  );

  // 2. Preserve the same ordering and shared ties inside each category
  await manager.query(
    `
    INSERT INTO category_rank_list (
      id,
      category_rank_list_run_id,
      category_rank,
      college_course_id,
      application_id,
      preference_no,
      index_total,
      subject_mark,
      english_mark,
      dob,
      student_name,
      gender,
      reservation_category_id
    )
    SELECT
      UUID(),
      rank_list_run_id,
      RANK() OVER (PARTITION BY reservation_category_id ORDER BY rank_general),
      college_course_id,
      application_id,
      preference_no,
      index_total,
      subject_mark,
      english_mark,
      dob,
      student_name,
      gender,
      reservation_category_id
    FROM general_rank_list
    WHERE rank_list_run_id = ?
    `,
    [runId],
  );

  // 3. Validate ranking completeness and return summary counts
  const [summary] = await manager.query(
    `
    SELECT
      COUNT(*) AS totalCandidates,
      COUNT(*) - COUNT(DISTINCT rank_general) AS unresolvedTies,
      COALESCE(
        SUM(
          preference_no < 1
          OR student_name = ''
          OR gender = ''
          OR reservation_category_id = ''
        ),
        0
      ) AS invalidRows
    FROM general_rank_list
    WHERE rank_list_run_id = ?
    `,
    [runId],
  );

  if (Number(summary.invalidRows) > 0) {
    throw new ConflictException(
      `Incomplete ranking data for college course ${collegeCourseId}`,
    );
  }

  return {
    totalCandidates: Number(summary.totalCandidates),
    unresolvedTies: Number(summary.unresolvedTies),
  };
}

export async function checkStoredRankings(
  manager: EntityManager,
  collegeCourseId: string,
  runId: string,
  totalCandidates: number,
): Promise<void> {
  await checkCompletedIndices(manager, collegeCourseId);

  const [summary] = await manager.query(
    `
    WITH ranked AS (
      SELECT
        college_course_id,
        application_id,
        preference_no,
        index_total,
        subject_mark,
        english_mark,
        dob,
        student_name,
        gender,
        reservation_category_id,
        pwd_status,
        ews_status,
        keralite,
        RANK() OVER (
          ORDER BY index_total DESC, subject_mark DESC, english_mark DESC, dob ASC, application_number ASC
        ) AS rank_general,
        RANK() OVER (
          PARTITION BY reservation_category_id
          ORDER BY index_total DESC, subject_mark DESC, english_mark DESC, dob ASC, application_number ASC
        ) AS category_rank
      FROM (
        SELECT
          choice.application_id,
          application.application_no AS application_number,
          choice.college_course_id,
          choice.priority_number AS preference_no,
          score.total_index AS index_total,
          COALESCE(score.subject_mark, 0) AS subject_mark,
          COALESCE(academic.english_mark, 0) AS english_mark,
          profile.date_of_birth AS dob,
          profile.full_name AS student_name,
          profile.gender,
          COALESCE(profile.is_keralite, 0) AS keralite,
          ${reservedSeatFlags},
          category.id AS reservation_category_id
        FROM applicant_options choice
        JOIN applications application ON application.id = choice.application_id
        LEFT JOIN applicant_indices score ON score.applicant_option_id = choice.id
        LEFT JOIN applicant_profile profile ON profile.application_id = application.id
        LEFT JOIN applicant_academic academic
          ON academic.application_id = application.id
          AND academic.level_type = '12TH'
        LEFT JOIN applicant_reservation reservation ON reservation.application_id = application.id
        ${reservationJoins}
        WHERE choice.college_course_id = ?
          AND choice.is_active = 1
          AND choice.deleted_at IS NULL
          AND application.status IN ('1', '2', 'SUBMITTED', 'VERIFIED')
          AND application.is_locked = 1
          AND application.is_application_fee_paid = 1
          AND application.submitted_at IS NOT NULL
          AND score.status = 'computed'
          AND score.is_eligible = 1
      ) AS eligible
    )
    SELECT
      (SELECT COUNT(*) FROM ranked) AS currentCount,
      (SELECT COUNT(DISTINCT rank_general) FROM ranked) AS distinctRanks,
      (SELECT COUNT(*) FROM general_rank_list WHERE rank_list_run_id = ?) AS generalCount,
      (SELECT COUNT(*) FROM category_rank_list WHERE category_rank_list_run_id = ?) AS categoryCount,
      COUNT(*) AS matchesCount
    FROM ranked
    JOIN general_rank_list USING (
      college_course_id,
      application_id,
      preference_no,
      index_total,
      subject_mark,
      english_mark,
      dob,
      student_name,
      gender,
      reservation_category_id,
      pwd_status,
      ews_status,
      keralite,
      rank_general
    )
    JOIN category_rank_list USING (
      college_course_id,
      application_id,
      preference_no,
      index_total,
      subject_mark,
      english_mark,
      dob,
      student_name,
      gender,
      reservation_category_id,
      category_rank
    )
    WHERE rank_list_run_id = ?
      AND category_rank_list_run_id = ?
    `,
    [collegeCourseId, runId, runId, runId, runId],
  );

  if (Number(summary.distinctRanks) !== Number(summary.currentCount)) {
    throw new ConflictException(
      'Identical merit after all section 7.3 checks. Resolve the tie before approval.',
    );
  }

  if (
    [
      summary.currentCount,
      summary.matchesCount,
      summary.generalCount,
      summary.categoryCount,
    ].some((count) => Number(count) !== totalCandidates)
  ) {
    throw new ConflictException('Ranking changed. Regenerate both lists.');
  }
}
