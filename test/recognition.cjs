require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  RecognitionCertificateService,
  requireRecognitionCertificate,
} = require('../src/modules/official-documents/services/recognition-certificate.service');
const {
  DefectMemoService,
} = require('../src/modules/official-documents/services/defect-memo.service');
const { UserRole } = require('../src/modules/users/enums/user-role.enum');
const {
  Allotment,
} = require('../src/modules/allotment/entities/allotment.gemini.entity');
const college = { id: 'college', role: UserRole.COLLEGE };
function setup(code = 'OTHERS', required = true) {
  const allotment = {
    id: 'seat',
    status: 'ALLOTTED',
    applicationId: 'application',
    collegeCourse: { college: { userId: college.id } },
  };
  const academic = {
    id: 'record',
    boardId: 7,
    educationBoard: { code, requiresRecognitionCertificate: required },
  };
  const manager = {
    findOne: async (entity) => (entity === Allotment ? allotment : academic),
    update: async (entity, id, changes) => Object.assign(allotment, changes),
  };
  const service = new RecognitionCertificateService({
    transaction: (callback) => callback(manager),
  });
  return {
    allotment,
    academic,
    check: () => requireRecognitionCertificate(manager, allotment),
    review: (decision, actor = college) =>
      service.reviewCertificate('seat', decision, actor),
  };
}
test('exempt seeded boards do not require a certificate', async () => {
  const boards = require('../src/database/seeds/syllabus/plusTwo/boards/board.seed.json');
  for (const board of boards) {
    assert.equal(board.requiresRecognitionCertificate, board.code === 'OTHERS');
    if (!board.requiresRecognitionCertificate)
      await setup(board.code, false).check();
  }
});
test('missing, invalid and outdated recognition reviews block admission', async () => {
  const { review, check, academic } = setup();
  await assert.rejects(check, /verification/);
  for (const decision of ['MISSING', 'INVALID']) {
    assert.equal((await review(decision)).requiresDefectMemo, true);
    await assert.rejects(check, /verification/);
  }
  await review('VERIFIED');
  await check();
  academic.boardId++;
  await assert.rejects(check, /verification/);
});
test('college may verify only its own current allotment', async () => {
  const { review, allotment } = setup();
  await assert.rejects(
    review('VERIFIED', { ...college, id: 'other' }),
    /another college/,
  );
  await assert.rejects(
    review('VERIFIED', { ...college, role: UserRole.APPLICANT }),
    /Forbidden/,
  );
  allotment.status = 'PERMANENT_ADMITTED';
  await assert.rejects(review('VERIFIED'), /awaiting admission/);
});
test('only Others accepts the three named recognition exemptions', async () => {
  for (const decision of [
    'NIOS',
    'KERALA_LITERACY_MISSION',
    'STATE_CENTRAL_EQUIVALENT',
  ]) {
    const { review, check } = setup();
    await review(decision);
    await check();
    await assert.rejects(setup('CUSTOM').review(decision), /Exemption/);
  }
});
test('college memo derives application and defect from its own review', async () => {
  const { review, allotment } = setup();
  const service = Object.create(DefectMemoService.prototype);
  service.allotmentRepo = { findOne: async () => allotment };
  service.createMemo = async (dto) => dto;
  const issue = (actor) =>
    service.issueRecognitionDefectMemo('seat', '2030-01-01', actor);
  await assert.rejects(issue(college), /No recognition/);
  await review('MISSING');
  await assert.rejects(issue({ ...college, id: 'other' }), /belong/);
  const memo = await issue(college);
  assert.equal(memo.applicationId, 'application');
  assert.equal(memo.items[0].defectCategory, 'MISSING');
});
