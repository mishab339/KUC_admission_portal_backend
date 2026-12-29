require('reflect-metadata');
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  SubmissionService,
  registrationCategory,
} = require('../src/modules/applications/services/submission.service');
const {
  windowOpen,
  lockDraft,
  hasValidOptionPriorities,
} = require('../src/modules/applications/services/application-state');
const {
  ApplicantOptionService,
} = require('../src/modules/applicant-option/services/applicant-option.service');
const {
  AcademicService,
} = require('../src/modules/academics/services/academic.service');
const {
  ApplicationStatus,
} = require('../src/modules/applications/enum/application-status.enum');
const {
  Application,
} = require('../src/modules/applications/entities/application.entity');
const { getMetadataArgsStorage } = require('typeorm');

const declaration = { declarationAccepted: true };
function fixture() {
  const app = {
    id: 'app',
    applicationType: 0,
    applicationNumber: 'UG100',
    userId: 'owner',
    status: ApplicationStatus.DRAFT,
    isLocked: false,
    isFrozen: false,
    isApplicationFeePaid: true,
    feeCategory: 'general',
  };
  const data = {
    Application: app,
    SystemWindow: {
      isActive: true,
      startsAt: new Date(0),
      endsAt: new Date(Date.now() + 60000),
    },
    GlobalRuleSet: [{ rules: [] }],
    ApplicantProfile: {
      dateOfBirth: '2005-01-01',
      submissionStatus: 'submitted',
    },
    ApplicantReservation: { category: { code: 'GENERAL', isActive: true } },
    ApplicantAcademic: [
      {
        educationBoard: { code: 'CBSE', name: 'Renamed board' },
        academicStream: { code: 'SCIENCE', streamName: 'Science' },
        numberOfAppearance: 1,
        subjectMarks: [
          {
            obtainedMarks: 70,
            maxMarks: 100,
            sectionSubject: {
              subject: { subjectCode: 'ENG' },
              boardSection: { section: { code: 'ENGLISH' } },
            },
          },
        ],
        totalMaxMark: 500,
        totalObtainedMark: 350,
      },
    ],
    ApplicantDocument: ['photo', 'signature'].map((documentType) => ({
      documentType,
      mediaFileId: 'file',
      status: 'PENDING',
    })),
    ApplicantOption: [
      {
        id: 'option',
        collegeCourse: {
          courseId: 'course',
          collegeId: 'college',
          college: { isActive: true },
          course: {
            isActive: true,
            isInCap: true,
            isAdmissionOpen: true,
            eligibilityRule: true,
            indexRule: { var: 'totalMarksObtained' },
          },
        },
        collegeCourseId: 'cc',
        priorityNumber: 1,
        applicantIndex: {
          status: 'computed',
          totalIndex: '850',
          isEligible: true,
        },
      },
    ],
    CollegeCourse: [{}],
  };
  const writes = [];
  const manager = {
    findOne: async (type, query) => {
      if (type === Application) {
        assert.equal(query.lock.mode, 'pessimistic_write');
        if (query.where.userId && query.where.userId !== app.userId)
          return null;
      }
      if (type.name === 'ApplicantAcademic') return data.ApplicantAcademic[0];
      return data[type.name];
    },
    upsert: async (entity, rows) => {
      data[entity.name] = rows;
      writes.push(entity.name);
    },
    findOneBy: async (t) => data[t.name],
    find: async (t) => data[t.name],
    update: async (t, where, patch) => {
      writes.push(t.name);
      Object.assign(data[t.name], patch);
    },
    save: async (t) => writes.push(t.name),
  };
  const db = { transaction: (fn) => fn(manager) };
  return { data, app, writes, manager, db, service: new SubmissionService(db) };
}
test('registration boundaries are inclusive and missing or disabled windows deny access', () => {
  const w = { isActive: true, startsAt: new Date(10), endsAt: new Date(20) };
  assert.deepEqual(
    [9, 10, 20, 21].map((n) => windowOpen(w, n)),
    [false, true, true, false],
  );
  assert.equal(windowOpen(null), false);
  assert.equal(windowOpen({ ...w, isActive: false }, 15), false);
});
test('varchar-backed numeric and named statuses load consistently', () => {
  const tr = getMetadataArgsStorage().columns.find(
    (x) => x.target === Application && x.propertyName === 'status',
  ).options.transformer;
  assert.equal(tr.from('0'), ApplicationStatus.DRAFT);
  assert.equal(tr.from('SUBMITTED'), ApplicationStatus.SUBMITTED);
  assert.equal(
    tr.from(tr.to(ApplicationStatus.VERIFIED)),
    ApplicationStatus.VERIFIED,
  );
});
test('frozen, locked, previously submitted and closed drafts cannot be edited', async () => {
  for (const patch of [
    { isFrozen: true },
    { isLocked: true },
    { submittedAt: new Date() },
    { status: ApplicationStatus.REJECTED },
  ]) {
    const { app, manager } = fixture();
    Object.assign(app, patch);
    await assert.rejects(lockDraft(manager, 'app'));
  }
  const f = fixture();
  f.data.SystemWindow.isActive = false;
  await assert.rejects(lockDraft(f.manager, 'app'));
});
test('readiness and submission reject missing records, failed indexes and payment discrepancies', async () => {
  for (const change of [
    (d) => (d.ApplicantProfile.submissionStatus = 'pending'),
    (d) => (d.ApplicantReservation = null),
    (d) => (d.ApplicantAcademic = []),
    (d) => d.ApplicantAcademic.push({}),
    (d) => d.ApplicantDocument.pop(),
    (d) => (d.ApplicantDocument[0].status = 'REJECTED'),
    (d) => (d.ApplicantOption = []),
    (d) => (d.ApplicantOption[0].applicantIndex = null),
    (d) => (d.ApplicantOption[0].applicantIndex.status = 'failed'),
    (d) => (d.ApplicantOption[0].applicantIndex.isEligible = false),
    (d) => (d.ApplicantOption[0].applicantIndex.totalIndex = 'NaN'),
    (d) => (d.CollegeCourse = []),
    (d) => (d.Application.isApplicationFeePaid = false),
    (d) => (d.ApplicantReservation.category.code = 'SC'),
    (d) => (d.SystemWindow.isActive = false),
  ]) {
    const { service, data, writes } = fixture();
    change(data);
    const result = await service.readiness('owner');
    assert.equal(result.canSubmit, false, String(change));
    assert.ok(result.blockers.length);
    await assert.rejects(service.submit('owner', declaration));
    assert.deepEqual(writes, []);
  }
});
test('final submission requires ownership and declaration then locks once and returns the same receipt', async () => {
  const { service, app, data, writes } = fixture();
  await assert.rejects(service.submit('other', declaration));
  await assert.rejects(
    service.submit('owner', { declarationAccepted: 'true' }),
  );
  assert.equal((await service.readiness('owner')).canSubmit, true);
  const receipt = await service.submit('owner', declaration);
  assert.equal(receipt.status, 'SUBMITTED');
  assert.equal(app.isLocked, true);
  assert.equal(data.ApplicantProfile.submissionStatus, 'locked');
  data.SystemWindow.isActive = false;
  assert.deepEqual(await service.submit('owner', declaration), receipt);
  assert.deepEqual(writes, [
    'ApplicantIndex',
    'ApplicantProfile',
    'Application',
  ]);
});
test('a stale application object cannot overwrite a submitted record or bypass ticket approval', async () => {
  const { app, db } = fixture();
  const stale = { ...app };
  Object.assign(app, {
    isLocked: true,
    status: ApplicationStatus.SUBMITTED,
    submittedAt: new Date(),
  });
  for (const correction of [false, true])
    await assert.rejects(
      ApplicantOptionService.prototype.submitOptions.call(
        { dataSource: db },
        stale,
        'owner',
        { options: [] },
        correction,
      ),
      (e) => e.getStatus() === 403,
    );
});
test('priority gaps and duplicate courses are invalid', () => {
  const a = { collegeCourseId: 'a', priorityNumber: 1 };
  assert.equal(
    hasValidOptionPriorities([a, { ...a, priorityNumber: 2 }]),
    false,
  );
  assert.equal(
    hasValidOptionPriorities([a, { collegeCourseId: 'b', priorityNumber: 3 }]),
    false,
  );
  assert.equal(
    hasValidOptionPriorities([a, { collegeCourseId: 'b', priorityNumber: 2 }]),
    true,
  );
});
test('reservation category and disability determine fee group', () => {
  assert.equal(registrationCategory({ category: { code: 'ST' } }), 'sc_st');
  assert.equal(registrationCategory({ category: { code: 'SEBC_MU' } }), 'sebc');
  assert.equal(
    registrationCategory({ category: { code: 'GENERAL' }, isPwbd: true }),
    'pwd',
  );
});
test('academic initialization validates without writing a partial transcript', async () => {
  const manager = { findOneBy: async () => null };
  const result = await AcademicService.prototype.initializeAcademic(
    'app',
    { registerNumber: ' 123 ' },
    manager,
  );
  assert.equal(result.registerNumber, '123');
  assert.equal(result.id, undefined);
});

test('submission rechecks the current course rule and replaces a stale score before locking', async () => {
  const { service, data } = fixture();
  const course = data.ApplicantOption[0].collegeCourse.course;
  course.eligibilityRule = false;
  await assert.rejects(
    service.submit('owner', declaration),
    /No longer eligible/,
  );
  assert.equal(data.ApplicantIndex, undefined);
  course.eligibilityRule = true;
  await service.submit('owner', declaration);
  assert.equal(data.ApplicantIndex[0].totalIndex, '840.0000000000');
});

test('draft status refreshes changed marks once and leaves frozen results alone', async () => {
  const { app, data, db, writes } = fixture();
  const readStatus = () =>
    ApplicantOptionService.prototype.getOptionsWithStatus.call(
      { dataSource: db },
      app,
      'owner',
    );
  assert.equal((await readStatus())[0].index.totalIndex, '840.0000000000');
  await readStatus();
  assert.equal(writes.length, 1);
  data.ApplicantAcademic[0].totalObtainedMark = 400;
  assert.equal((await readStatus())[0].index.totalIndex, '960.0000000000');
  app.isFrozen = true;
  data.ApplicantAcademic[0].totalObtainedMark = 300;
  assert.equal((await readStatus())[0].index.totalIndex, '960.0000000000');
  assert.equal(writes.length, 2);
});

test('SAY submission uses the supplementary window and the usual payment, options and locking checks', async () => {
  const { data, service, manager, app } = fixture();
  const registration = {
    key: 'supplementary_registration',
    startsAt: new Date(Date.now() - 60000),
    endsAt: new Date(Date.now() + 60000),
    isActive: true,
  };
  const findOne = manager.findOne;
  manager.findOne = (entity, query) => entity.name === 'SystemWindow'
    ? (query.where.key === registration.key ? registration : null)
    : findOne(entity, query);
  const academic = data.ApplicantAcademic[0];
  academic.numberOfAppearance = 2;
  academic.isSayExamination = true;
  const year = new Intl.DateTimeFormat('en-IN', { year: 'numeric', timeZone: 'Asia/Kolkata' }).format(registration.startsAt);
  academic.passingMonthYear = '01/' + (Number(year) - 1);
  assert.equal((await service.readiness('owner')).canSubmit, false);
  await assert.rejects(service.submit('owner', declaration));
  academic.passingMonthYear = '01/' + year;
  const readiness = await service.readiness('owner');
  assert.equal(readiness.registrationWindow, registration.key);
  assert.equal(readiness.canSubmit, true);
  app.isApplicationFeePaid = false;
  await assert.rejects(service.submit('owner', declaration));
  app.isApplicationFeePaid = true;
  assert.equal((await service.submit('owner', declaration)).status, 'SUBMITTED');
  assert.equal(app.isLocked, true);
});

test('a regular applicant can submit during supplementary registration', async () => {
  const { data, service, manager } = fixture();
  data.SystemWindow.key = 'supplementary_registration';
  const findOne = manager.findOne;
  manager.findOne = (entity, query) => entity.name === 'SystemWindow'
    ? (query.where.key === data.SystemWindow.key ? data.SystemWindow : null)
    : findOne(entity, query);
  assert.equal((await service.readiness('owner')).canSubmit, true);
  assert.equal((await service.submit('owner', declaration)).status, 'SUBMITTED');
});

test('SAY applicants still need the supplementary window', async () => {
  const { data, service } = fixture();
  data.SystemWindow.key = 'application_registration';
  data.ApplicantAcademic[0].isSayExamination = true;
  assert.equal((await service.readiness('owner')).canSubmit, false);
  await assert.rejects(service.submit('owner', declaration));
});
