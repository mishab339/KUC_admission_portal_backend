require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  AdmissionDecisionService,
  releaseSeat,
} = require('../src/modules/admission/services/admission-decision.service');
const {
  ClaimRemovalService,
} = require('../src/modules/admission/services/claim-removal.service');
const {
  QUOTA_COLUMN_PAIRS,
} = require('../src/modules/seat-matrix/services/seat-vacancy.service');
const {
  AllotmentClaudeEngineService,
} = require('../src/modules/allotment/services/allotment-engine.claude.service');
const {
  requireReportingWindow,
} = require('../src/modules/admission/services/reporting-window');
function vacancy() {
  const row = { roundId: 'r', collegeCourseId: 'course' };
  for (const pair of QUOTA_COLUMN_PAIRS) {
    row[pair.availCol] = 0;
    row[pair.allotCol] = 0;
  }
  row.generalAvailable = 3;
  row.generalAllotted = 1;
  return row;
}
function fixture() {
  const round = {
    id: 'r',
    roundType: 'FIRST_ALLOTMENT',
    status: 'REPORTING_OPEN',
    reportingStartDate: new Date(Date.now() - 60000),
    reportingEndDate: new Date(Date.now() + 60000),
  };
  const seat = {
    id: 'seat',
    applicationId: 'a',
    roundId: 'r',
    collegeCourseId: 'course',
    allottedQuota: 'OPEN_MERIT',
    status: 'ALLOTTED',
    allottedPreferenceNumber: 3,
    application: { userId: 'student' },
    collegeCourse: { college: { userId: 'college' } },
  };
  const rows = {
    AllotmentRound: round,
    Allotment: seat,
    ApplicantProfile: { isKeralite: true },
    ApplicantReservation: { category: { code: 'GENERAL' } },
    ApplicantAcademic: {
      subjectMarks: [{ obtainedMarks: 90 }],
      educationBoard: { requiresRecognitionCertificate: false },
    },
    SeatVacancy: vacancy(),
  };
  const manager = {
    findOne: async (type, query) => {
      if (type.name === 'Allotment') assert.equal(query.where.isTrial, false);
      return rows[type.name];
    },
    findOneOrFail: async (type, query) => {
      if (type.name === 'SeatVacancy')
        assert.deepEqual(query.where, {
          roundId: 'r',
          collegeCourseId: 'course',
        });
      return rows[type.name];
    },
    find: async (type) =>
      type.name === 'ApplicantDocument'
        ? ['photo', 'signature'].map(documentType => ({documentType, mediaFile: {id:documentType}, status: 'PENDING'}))
        :
      type.name === 'Allotment'
        ? [seat]
        : [{ id: 'option', priorityNumber: 1 }],
    update: async (type, id, fields) => {
      Object.assign(rows[type.name], fields);
      return { affected: 1 };
    },
    existsBy: async (type) => !!rows[type.name],
    create: (type, data) => data,
    save: async (type, data) => data,
  };
  const source = { transaction: (run) => run(manager) };
  return {
    round,
    seat,
    rows,
    manager,
    source,
    service: new AdmissionDecisionService(source),
  };
}
test('admin opens only published real rounds within the reporting dates', async () => {
  const { round, service } = fixture();
  round.status = 'ALLOTMENT_PUBLISHED';
  round.roundType = 'TRIAL';
  await assert.rejects(service.openReporting('r'), /Trial/);
  round.roundType = 'FIRST_ALLOTMENT';
  await service.openReporting('r');
  assert.equal(round.status, 'REPORTING_OPEN');
  assert.throws(
    () => requireReportingWindow(round, round.reportingEndDate),
    /not open/,
  );
  await assert.rejects(service.reconcileNonReportedCandidates('r'), /deadline/);
});
test('only assigned college verifies, student decides, no payment is recorded', async () => {
  const { service, seat } = fixture();
  const decide = (user, decision) =>
    service.submitAdmissionDecision('r', 'a', user, decision);
  await assert.rejects(service.verifyDocuments('r', 'a', 'other'), /Forbidden/);
  await assert.rejects(decide('student', 'TEMPORARY'), /verification/);
  const { checklist } = await service.documentChecklist('r', 'a', 'college');
  await assert.rejects(service.verifyDocuments('r', 'a', 'college', ['APPLICATION']), /Verify every/);
  await service.verifyDocuments('r', 'a', 'college', checklist.map(item => item.code));
  await assert.rejects(decide('other', 'PERMANENT'), /Forbidden/);
  await decide('student', 'TEMPORARY');
  assert.equal(seat.status, 'TEMPORARY_ADMITTED');
  assert.equal(seat.feePaidAt, undefined);
  await service.cancelHigherOptions('r', 'a', 'student', ['option']);
  assert.deepEqual(seat.cancelledOptionIds, ['option']);
  await decide('student', 'PERMANENT');
  assert.equal(seat.status, 'PERMANENT_ADMITTED');
  await assert.rejects(decide('student', 'TEMPORARY'), /Cannot change/);
});
test('first preference cannot float, unresolved memo prevents admission', async () => {
  const { service, seat, rows } = fixture();
  seat.allottedPreferenceNumber = 1;
  const { checklist } = await service.documentChecklist('r', 'a', 'college');
  await assert.rejects(service.verifyDocuments('r', 'a', 'college', ['APPLICATION']), /Verify every/);
  await service.verifyDocuments('r', 'a', 'college', checklist.map(item => item.code));
  await assert.rejects(
    service.submitAdmissionDecision('r', 'a', 'student', 'TEMPORARY'),
    /First preference/,
  );
  rows.DefectMemo = { status: 'OPEN' };
  await assert.rejects(
    service.submitAdmissionDecision('r', 'a', 'student', 'PERMANENT'),
    /defect/,
  );
});
test('close releases open merit exactly once and separates document rejection from non-reporting', async () => {
  for (const defect of [true, false]) {
    const { service, seat, round, rows } = fixture();
    round.reportingEndDate = new Date(0);
    if (defect) rows.DefectMemo = { status: 'OPEN' };
    const result = await service.reconcileNonReportedCandidates('r');
    assert.equal(result.released, 1);
    assert.equal(
      seat.status,
      defect ? 'REJECTED_VERIFICATION' : 'CANCELLED_NON_REPORTING',
    );
    assert.equal(rows.SeatVacancy.generalAvailable, 4);
    assert.equal(rows.SeatVacancy.generalAllotted, 0);
    assert.equal(round.status, 'REPORTING_CLOSED');
    await assert.rejects(service.reconcileNonReportedCandidates('r'));
    if (defect) {
      await service.requestReconsideration('r', 'a', 'student');
      assert.ok(seat.reconsiderationRequestedAt);
    } else
      await assert.rejects(service.requestReconsideration('r', 'a', 'student'));
  }
});
test('reserved vacancies never fall back to open merit, PwBD is physical only', () => {
  for (const [quota, column] of Object.entries({
    SC: 'sc',
    ST: 'st',
    SEBC_OBH: 'sebcObh',
    SEBC_OBX: 'sebcObx',
    SEBC_LC: 'sebcLc',
    SEBC_MU: 'sebcMu',
    SEBC_ETB: 'sebcEtb',
    EWS: 'ews',
    PWBD: 'pwbd',
  })) {
    const row = vacancy();
    row[column + 'Allotted'] = 1;
    const seat = {
      roundId: 'r',
      collegeCourseId: 'course',
      allottedQuota: quota,
    };
    releaseSeat(row, seat);
    assert.equal(row.generalAvailable, 3);
    assert.equal(row[column + 'Available'], 1);
    assert.equal(row.totalCapAvailable, quota === 'PWBD' ? 3 : 4);
    assert.equal(row.totalPhysicalAvailable, 4);
    assert.throws(() => releaseSeat(row, seat));
  }
});
test('cancelled higher options are absent from next round, original ranks unchanged', async () => {
  const rows = ['higher', 'cancelled', 'held'].map(
    (collegeCourseId, index) => ({
      collegeCourseId,
      optionId: collegeCourseId,
      applicationId: 'a',
      rankGeneral: 1,
      categoryCode: 'GENERAL',
      priorityNumber: index + 1,
      indexTotal: 500,
    }),
  );
  const query = {
    innerJoin() {
      return this;
    },
    leftJoin() {
      return this;
    },
    select() {
      return this;
    },
    getRawMany: async () => rows,
  };
  const engine = new AllotmentClaudeEngineService();
  const result = await engine.loadApplicantsForAllotment(
    { createQueryBuilder: () => query },
    new Set(),
    new Map([
      [
        'a',
        {
          collegeCourseId: 'held',
          cancelledOptionIds: ['cancelled'],
          allottedQuota: 'OPEN_MERIT',
        },
      ],
    ]),
  );
  assert.deepEqual(result.applicants[0].preferredCollegeCourseIds, [
    'higher',
    'held',
  ]);
  assert.equal(result.ranks.size, 3);
});
test('claim removal requires the disputed claim and a student request, refreshes only affected options', async () => {
  const { seat, source, rows, manager } = fixture();
  rows.DefectMemo = {
    id: 'memo',
    applicationId: 'a',
    allotmentId: 'seat',
    items: [{}],
    snapshotData: { claim: 'NCC' },
    status: 'OPEN',
  };
  rows.ApplicantReservation = {
    applicationId: 'a',
    category: { code: 'GENERAL' },
    hasNcc: true,
    nccCertificateType: 'C',
  };
  rows.ApplicantIndex = {};
  manager.find = async () => [
    { id: 'option', collegeCourse: { courseId: 'c', collegeId: 'college' } },
  ];
  const claims = new ClaimRemovalService(
    source,
    {
      getApplicantEligibilityAndIndexingData: async (id, reservation) => {
        assert.equal(reservation.hasNcc, false);
        return {};
      },
    },
    { evaluateOptionIndexMark: async () => null },
  );
  const remove = (claim) =>
    claims.removeClaim('memo', 'staff', {
      claim,
      reason: 'Invalid certificate',
    });
  await assert.rejects(remove('NCC'), /reconsideration/);
  seat.status = 'REJECTED_VERIFICATION';
  seat.reconsiderationRequestedAt = new Date();
  await assert.rejects(remove('EWS'), /exact claim/);
  await remove('NCC');
  assert.equal(rows.ApplicantReservation.nccCertificateType, null);
  assert.equal(rows.ApplicantIndex.isEligible, false);
  assert.equal(rows.DefectMemo.status, 'VERIFIED_CLEARED');
});

test('admission routes enforce separate roles and reject forged fee data', async () => {
  const {
    AdmissionDecisionController,
  } = require('../src/modules/admission/controller/admission-decision.controller');
  const {
    SubmitDecisionDto,
  } = require('../src/modules/admission/dto/create-admission.dto');
  const { ValidationPipe } = require('@nestjs/common');
  const controller = AdmissionDecisionController.prototype;
  for (const [method, roles] of Object.entries({
    open: ['admin'],
    close: ['admin'],
    verify: ['college'],
    submitDecision: ['applicant'],
    reconsider: ['applicant'],
    cancelHigherOptions: ['applicant'],
    removeClaim: ['section', 'admin'],
  })) {
    assert.deepEqual(Reflect.getMetadata('roles', controller[method]), roles);
  }
  const validation = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const validate = (body) =>
    validation.transform(body, { type: 'body', metatype: SubmitDecisionDto });
  await assert.rejects(
    validate({ decision: 'PERMANENT', feeTransactionId: 'fake' }),
  );
  await assert.rejects(validate({ decision: 'unknown' }));
  assert.equal(
    (await validate({ decision: 'TEMPORARY' })).decision,
    'TEMPORARY',
  );
});
test('expired memo can reopen only for reconsideration and requires replacement evidence', async () => {
  const {
    DefectMemoService,
  } = require('../src/modules/official-documents/services/defect-memo.service');
  const { source, manager, rows, seat } = fixture();
  const memo = (rows.DefectMemo = {
    id: 'memo',
    applicationId: 'a',
    allotmentId: 'seat',
    items: [{ id: 'item', itemStatus: 'PENDING' }],
    status: 'EXPIRED',
  });
  manager.getRepository = () => ({
    findOne: async () => memo,
    save: async (row) => row,
  });
  const documents = Object.create(DefectMemoService.prototype);
  documents.dataSource = source;
  documents.auditService = { log: async () => {} };
  const actor = { id: 'staff', role: 'section' };
  const reopen = () =>
    documents.reopenForReconsideration(
      'memo',
      new Date(Date.now() + 60000).toISOString(),
      actor,
    );
  await assert.rejects(reopen(), /reconsideration/);
  seat.status = 'REJECTED_VERIFICATION';
  seat.reconsiderationRequestedAt = new Date();
  await reopen();
  assert.equal(memo.status, 'OPEN');
  const approve = () =>
    documents.reviewDefectMemo(
      'memo',
      { items: [{ itemId: 'item', decision: 'APPROVED' }] },
      actor,
    );
  await assert.rejects(approve(), /replacement/);
  Object.assign(memo.items[0], {
    resolutionFileId: 'proof',
    itemStatus: 'RESUBMITTED',
  });
  await approve();
  assert.equal(memo.status, 'VERIFIED_CLEARED');
  assert.equal(seat.status, 'REJECTED_VERIFICATION');
});

test('rejecting a category claim preserves personal details and verified replacement restores eligibility', async () => {
  const {
    getEligibleCategoryCode,
  } = require('../src/modules/reservation/entities/applicant-reservation.entity');
  const {
    DefectMemoService,
  } = require('../src/modules/official-documents/services/defect-memo.service');
  const { seat, source, rows, manager } = fixture();
  seat.status = 'REJECTED_VERIFICATION';
  seat.reconsiderationRequestedAt = new Date();
  const memo = (rows.DefectMemo = {
    id: 'memo',
    applicationId: 'a',
    allotmentId: 'seat',
    items: [{ id: 'item' }],
    snapshotData: { claim: 'CATEGORY' },
    status: 'OPEN',
  });
  const original = {
    applicationId: 'a',
    category: { code: 'SC' },
    categoryId: 2,
    casteId: 9,
    religionId: 4,
    isEligibleForCommunityReservation: true,
    isOec: true,
    isPwbd: true,
  };
  const reservation = (rows.ApplicantReservation = {
    ...original,
    isCategoryClaimRejected: false,
  });
  const categories = [];
  rows.ApplicantIndex = {};
  manager.find = async () => [
    {
      id: 'option',
      collegeCourse: { courseId: 'course', collegeId: 'college' },
    },
  ];
  manager.getRepository = () => ({
    findOne: async () => memo,
    save: async (row) => row,
  });
  const claims = new ClaimRemovalService(
    source,
    {
      getApplicantEligibilityAndIndexingData: async (id, data) => {
        assert.equal(id, 'a');
        categories.push(getEligibleCategoryCode(data));
        return {};
      },
    },
    { evaluateOptionIndexMark: async () => null },
  );
  await claims.removeClaim('memo', 'staff', {
    claim: 'CATEGORY',
    reason: 'Invalid certificate',
  });
  assert.deepEqual(reservation, { ...original, isCategoryClaimRejected: true });
  assert.deepEqual(categories, ['GENERAL']);
  const documents = Object.create(DefectMemoService.prototype);
  documents.dataSource = source;
  documents.auditService = { log: async () => {} };
  documents.claims = claims;
  const actor = { id: 'staff', role: 'section' };
  await documents.reopenForReconsideration(
    'memo',
    new Date(Date.now() + 60000).toISOString(),
    actor,
  );
  const approve = () =>
    documents.reviewDefectMemo(
      'memo',
      { items: [{ itemId: 'item', decision: 'APPROVED' }] },
      actor,
    );
  await assert.rejects(approve(), /replacement/);
  assert.equal(reservation.isCategoryClaimRejected, true);
  Object.assign(memo.items[0], {
    resolutionFileId: 'proof',
    itemStatus: 'RESUBMITTED',
  });
  await approve();
  assert.deepEqual(reservation, {
    ...original,
    isCategoryClaimRejected: false,
  });
  assert.deepEqual(categories, ['GENERAL', 'SC']);
});

test('category rejection preserves personal details and approved replacement restores eligibility', async () => {
  const {
    getEligibleCategoryCode,
  } = require('../src/modules/reservation/entities/applicant-reservation.entity');
  const {
    DefectMemoService,
  } = require('../src/modules/official-documents/services/defect-memo.service');
  const { seat, source, rows, manager } = fixture();
  seat.status = 'REJECTED_VERIFICATION';
  seat.reconsiderationRequestedAt = new Date();
  const memo = (rows.DefectMemo = {
    id: 'memo',
    applicationId: 'a',
    allotmentId: 'seat',
    items: [{ id: 'item' }],
    snapshotData: { claim: 'CATEGORY' },
    status: 'OPEN',
  });
  const original = {
    applicationId: 'a',
    category: { code: 'SC' },
    categoryId: 2,
    casteId: 9,
    religionId: 4,
    isEligibleForCommunityReservation: true,
    isOec: true,
    isPwbd: true,
  };
  const reservation = (rows.ApplicantReservation = {
    ...original,
    isCategoryClaimRejected: false,
  });
  const categories = [];
  rows.ApplicantIndex = {};
  manager.find = async () => [
    {
      id: 'option',
      collegeCourse: { courseId: 'course', collegeId: 'college' },
    },
  ];
  manager.getRepository = () => ({
    findOne: async () => memo,
    save: async (row) => row,
  });
  const claims = new ClaimRemovalService(
    source,
    {
      getApplicantEligibilityAndIndexingData: async (id, data) => {
        assert.equal(id, 'a');
        categories.push(getEligibleCategoryCode(data));
        return {};
      },
    },
    { evaluateOptionIndexMark: async () => null },
  );
  await claims.removeClaim('memo', 'staff', {
    claim: 'CATEGORY',
    reason: 'Invalid certificate',
  });
  assert.deepEqual(reservation, { ...original, isCategoryClaimRejected: true });
  assert.deepEqual(categories, ['GENERAL']);
  const documents = Object.create(DefectMemoService.prototype);
  documents.dataSource = source;
  documents.auditService = { log: async () => {} };
  documents.claims = claims;
  const actor = { id: 'staff', role: 'section' };
  await documents.reopenForReconsideration(
    'memo',
    new Date(Date.now() + 60000).toISOString(),
    actor,
  );
  const approve = () =>
    documents.reviewDefectMemo(
      'memo',
      { items: [{ itemId: 'item', decision: 'APPROVED' }] },
      actor,
    );
  await assert.rejects(approve(), /replacement/);
  assert.equal(reservation.isCategoryClaimRejected, true);
  Object.assign(memo.items[0], {
    resolutionFileId: 'proof',
    itemStatus: 'RESUBMITTED',
  });
  await approve();
  assert.deepEqual(reservation, {
    ...original,
    isCategoryClaimRejected: false,
  });
  assert.deepEqual(categories, ['GENERAL', 'SC']);
});
