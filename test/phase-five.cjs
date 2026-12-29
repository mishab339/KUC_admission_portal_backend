require('reflect-metadata');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  generateRankLists,
  approveRankLists,
  requireApprovedRankings,
} = require('../src/modules/rank-lists/services/paired-rank-lists');
const {
  RankListQueueProducer,
} = require('../src/modules/rank-lists/queues/rank-list.producer');
function indexQueryBuilder(missingApplication) {
  const query = {
    select() {
      return this;
    },
    innerJoin() {
      return this;
    },
    leftJoin() {
      return this;
    },
    where() {
      return this;
    },
    andWhere() {
      return this;
    },
    limit(count) {
      assert.equal(count, 1);
      return this;
    },
    getRawOne: async () => missingApplication,
  };
  return query;
}
test('SQL ranks by merit then application number in both lists and approval', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const {
    saveRankings,
  } = require('../src/modules/rank-lists/services/ranking-inputs');
  const database = new DatabaseSync(':memory:');
  database.function('UUID', require('node:crypto').randomUUID);
  const fields =
    'college_course_id,application_id,preference_no,index_total,subject_mark,english_mark,dob,student_name,gender,reservation_category_id';
  database.exec(`
 CREATE TABLE general_rank_list (id,rank_list_run_id,rank_general,${fields},pwd_status,ews_status,keralite,UNIQUE(rank_list_run_id,application_id));
 CREATE TABLE category_rank_list (id,category_rank_list_run_id,category_rank,${fields});
 CREATE TABLE applicant_options(application_id,college_course_id,priority_number,is_active,deleted_at);
 CREATE TABLE applications(id,application_no,status,is_locked,is_application_fee_paid,submitted_at);
 CREATE TABLE applicant_indices(applicant_option_id,status,is_eligible,total_index,subject_mark);
 ALTER TABLE applicant_options ADD COLUMN id;
 CREATE TABLE applicant_profile(application_id,date_of_birth,full_name,gender,is_keralite);
 CREATE TABLE applicant_academic(id,application_id,level_type,english_mark);
 CREATE TABLE applicant_reservation(application_id,category_id,is_pwbd,is_ews,is_category_claim_rejected);
 CREATE TABLE reservation_categories(id,is_active,code);
 INSERT INTO reservation_categories VALUES (1,1,'SC'),(2,1,'ST'),(3,1,'GENERAL');
 `);
  function add(
    id,
    score = 960,
    subject = 160,
    english = 75,
    dob = '2005-03-04',
    category = 1,
  ) {
    database
      .prepare("INSERT INTO applicant_options VALUES(?,'course',1,1,NULL,?)")
      .run(id, id);
    database
      .prepare("INSERT INTO applications VALUES(?,?,'1',1,1,1)")
      .run(id, id === 'young' ? 'APP000001' : 'APP000002' + id);
    database
      .prepare("INSERT INTO applicant_indices VALUES(?,'computed',1,?,?)")
      .run(id, score, subject);
    database
      .prepare("INSERT INTO applicant_profile VALUES(?,?,'student','female',1)")
      .run(id, dob);
    database
      .prepare("INSERT INTO applicant_academic VALUES(?,?,'12TH',?)")
      .run(id, id, english * 2);
    database
      .prepare('INSERT INTO applicant_reservation VALUES(?,?,0,0,0)')
      .run(id, category);
  }
  const manager = {
    createQueryBuilder: () => indexQueryBuilder(),
    query: async (sql, values) => database.prepare(sql).all(...values),
  };
  try {
    add('young');
    add('older', 960, 160, 75, '2004-03-04');
    add('english', 960, 160, 90);
    add('subject', 960, 170, 75, '2005-03-04', 2);
    add('index', 960.0000000001);
    add('tie');
    add('lower', 900);
    add('ineligible');
    database.exec(
      "UPDATE applicant_indices SET is_eligible=0 WHERE applicant_option_id='ineligible'",
    );
    const result = await saveRankings(manager, 'course', 'run');
    assert.deepEqual(result, { totalCandidates: 7, unresolvedTies: 0 });
    const {
      checkStoredRankings,
    } = require('../src/modules/rank-lists/services/ranking-inputs');
    await checkStoredRankings(manager, 'course', 'run', 7);
    const rows = database
      .prepare(
        'SELECT application_id,rank_general,category_rank FROM general_rank_list JOIN category_rank_list USING(application_id) ORDER BY rank_general,application_id',
      )
      .all();
    assert.deepEqual(
      rows.map((row) => Object.values(row)),
      [
        ['index', 1, 1],
        ['subject', 2, 1],
        ['english', 3, 2],
        ['older', 4, 3],
        ['young', 5, 4],
        ['tie', 6, 5],
        ['lower', 7, 6],
      ],
    );
    database.exec(
      "UPDATE applicant_reservation SET is_category_claim_rejected=1 WHERE application_id='index'",
    );
    await assert.rejects(
      checkStoredRankings(manager, 'course', 'run', 7),
      /Ranking changed/,
    );
    await saveRankings(manager, 'course', 'corrected');
    await checkStoredRankings(manager, 'course', 'corrected', 7);
    const corrected = database
      .prepare(
        "SELECT reservation_category_id FROM general_rank_list JOIN category_rank_list USING(application_id,reservation_category_id) WHERE rank_list_run_id='corrected' AND category_rank_list_run_id='corrected' AND application_id='index'",
      )
      .get();
    assert.equal(corrected.reservation_category_id, 3);
    database.exec(
      "UPDATE applicant_reservation SET is_category_claim_rejected=0 WHERE application_id='index'",
    );
    await assert.rejects(
      checkStoredRankings(manager, 'course', 'corrected', 7),
      /Ranking changed/,
    );
    await checkStoredRankings(manager, 'course', 'run', 7);
  } finally {
    database.close();
  }
});
test('both batch routes submit the same deduplicated job with retries', async () => {
  const calls = [];
  const producer = new RankListQueueProducer({
    addBulk: async (jobs) => calls.push(jobs),
  });
  await producer.addToGeneralRankListQueue(['course', 'course'], 'admin');
  await producer.addToCategoryRankListQueue('admin', ['course']);
  assert.equal(calls[0].length, 1);
  assert.deepEqual(calls[0], calls[1]);
  assert.equal(calls[0][0].opts.attempts, 3);
});
test('pending identical merit and missing approved runs block release', async () => {
  const manager = {
    findOne: async (table) =>
      table.name === 'CollegeCourse' ? { id: 'course' } : null,
    createQueryBuilder: () => indexQueryBuilder(),
    findOneOrFail: async () => ({ id: 'course' }),
    findOneBy: async () => ({
      collegeCourseId: 'course',
      status: 'pending',
      totalCandidates: 2,
    }),
    existsBy: async () => true,
    query: async (sql) =>
      sql.includes('distinctRanks')
        ? [{ distinctRanks: 1, currentCount: 2 }]
        : [],
  };
  await assert.rejects(
    approveRankLists(
      { transaction: (_, work) => work(manager) },
      'course',
      'run',
      'admin',
    ),
    /Identical merit/,
  );
  await assert.rejects(
    requireApprovedRankings({
      query: async () => [{ collegeCourseId: 'course' }],
      find: async () => [],
    }),
    /Approve both/,
  );
});
test('generation writes a pending pair with a shared ID and never supersedes approved rows', async () => {
  const saved = [];
  const manager = {
    findOne: async (table) =>
      table.name === 'CollegeCourse' ? { id: 'course' } : null,
    createQueryBuilder: () => indexQueryBuilder(),
    findOneOrFail: async () => ({ id: 'course' }),
    query: async (sql) =>
      sql.includes('unresolvedTies')
        ? [{ totalCandidates: 0, unresolvedTies: 0 }]
        : [],
    update: async (table, condition) =>
      assert.equal(condition.status, 'pending'),
    insert: async (table, row) => saved.push(row),
  };
  const result = await generateRankLists(
    { transaction: (_, work) => work(manager) },
    'course',
    'admin',
  );
  assert.equal(saved.length, 2);
  assert.ok(
    saved.every(
      (row) =>
        row.id === result.runId &&
        row.status === 'pending' &&
        result.totalCandidates === 0,
    ),
  );
});

test('review shows both people in an exact tie and ranks PwBD by merit', async () => {
  const {
    readRankLists,
  } = require('../src/modules/rank-lists/services/paired-rank-lists');
  const rows = [
    { applicationId: 'one', rankGeneral: 1, pwdStatus: false },
    { applicationId: 'two', rankGeneral: 2, pwdStatus: true },
    { applicationId: 'three', rankGeneral: 2, pwdStatus: true },
    { applicationId: 'four', rankGeneral: 4, pwdStatus: true },
  ];
  const result = await readRankLists(
    {
      findOneBy: async () => ({ id: 'run', totalCandidates: 4 }),
      existsBy: async () => true,
      find: async () => rows,
    },
    'run',
  );
  assert.deepEqual(
    result.pwbd.map((entry) => entry.pwbdRank),
    [1, 1, 3],
  );
  assert.deepEqual(
    result.unresolvedTies.map((entry) => entry.applicationId),
    ['two', 'three'],
  );
});

test('any outstanding correction stops generation before reading scores', async () => {
  for (const pendingTable of ['CorrectionRequest', 'OptionChangeRequest']) {
    const manager = {
      findOne: async (table) =>
        table.name === 'CollegeCourse'
          ? { id: 'course' }
          : table.name === pendingTable
            ? { applicationId: 'pending-app' }
            : null,
    };
    const dataSource = {
      transaction: async (isolation, work) =>
        work ? work(manager) : undefined,
    };
    await assert.rejects(
      generateRankLists(dataSource, 'course', 'admin'),
      /pending corrections.*pending-app/,
    );
  }
});

test('unfinished indices block generation without loading score details', async () => {
  const {
    checkCompletedIndices,
  } = require('../src/modules/rank-lists/services/ranking-inputs');
  await assert.rejects(
    checkCompletedIndices(
      { createQueryBuilder: () => indexQueryBuilder({ applicationId: 'app' }) },
      'course',
    ),
    /Compute all applicant indices/,
  );
});

test('Nest resolves the API and both worker queues through the same generation provider', async () => {
  const { Test } = require('@nestjs/testing');
  const { Global, Module } = require('@nestjs/common');
  const { DataSource } = require('typeorm');
  const { getQueueToken } = require('@nestjs/bullmq');
  const {
    QUEUE_NAMES,
  } = require('../src/infrastructure/queue/queue.constants');
  const {
    RankListModule,
  } = require('../src/modules/rank-lists/rank-list.module');
  const {
    RankListController,
  } = require('../src/modules/rank-lists/controllers/rank-list.controller');
  const {
    RankListWorkerModule,
  } = require('../src/modules/rank-lists/worker/rank-list-worker.module');
  const {
    RankListGenerationService,
  } = require('../src/modules/rank-lists/services/rank-list-generation.service');
  const {
    GeneralRankListGenerationProcessor,
    CategoryRankListGenerationProcessor,
  } = require('../src/modules/rank-lists/worker/rank-list-queue.processor');
  class TestDatabaseModule {}
  Global()(TestDatabaseModule);
  Module({
    providers: [
      {
        provide: DataSource,
        useValue: {
          entityMetadatas: [],
          options: { type: 'mysql' },
          getRepository: () => ({}),
        },
      },
    ],
    exports: [DataSource],
  })(TestDatabaseModule);
  const builder = Test.createTestingModule({
    imports: [TestDatabaseModule, RankListModule, RankListWorkerModule],
  });
  for (const queue of [
    QUEUE_NAMES.GENERAL_RANK_LIST_GENERATION_QUEUE,
    QUEUE_NAMES.CATEGORY_RANK_LIST_GENERATION_QUEUE,
  ]) {
    builder
      .overrideProvider(getQueueToken(queue))
      .useValue({ addBulk: async () => [] });
  }
  const app = await builder.compile();
  try {
    const generation = app.get(RankListGenerationService);
    generation.generateForCollegeCourse = async (
      collegeCourseId,
      triggeredBy,
    ) => ({ collegeCourseId, triggeredBy });
    const expected = { collegeCourseId: 'course', triggeredBy: 'admin' };
    const controller = app.get(RankListController);
    assert.deepEqual(
      await controller.generateGeneralRankListForCourse('course', 'admin'),
      expected,
    );
    assert.deepEqual(
      await controller.generateCategoryRankListForCourse('course', {}, 'admin'),
      expected,
    );
    for (const processor of [
      GeneralRankListGenerationProcessor,
      CategoryRankListGenerationProcessor,
    ]) {
      const progress = [];
      const result = await app.get(processor).process({
        data: expected,
        updateProgress: async (value) => progress.push(value),
      });
      assert.deepEqual(result, expected);
      assert.deepEqual(progress, [10, 100]);
    }
  } finally {
    await app.close();
  }
});
