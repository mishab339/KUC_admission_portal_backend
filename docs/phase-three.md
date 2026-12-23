# Phase 3 academic configuration

Keep one reusable configuration. The course table still holds eligibility and index JSON Logic.

## Configure a board

1. Activate the board, academic stream and board-stream mapping. The API accepts the master stream ID. Use an existing supported board and stream label because these two values still use the portal's label normalization.
2. Create subjects with an immutable uppercase code of at most 20 characters. The first character must be a letter. Use letters, digits and underscores. These are internal identifiers. Keep the printed name for display. Subject edits can change the display name only.
3. For a university-approved equivalent, create a distinct subject with equivalentCode pointing to a canonical code. It inherits language status and group membership at creation. Chains are rejected. Equivalence applies wherever the subject is mapped. Review this before assigning it across boards. COMMERCE membership drives the commerce count.
4. Attach sections to the board. Omit streamId for a shared section. A given section cannot be both shared and specific to the same stream. Use isRequired, minSubject, maxSubject, displayOrder and isSelectable. An optional section may be skipped. Once selected, its limits and compulsory subjects apply.
5. Set subjectRole to ENGLISH, ADDITIONAL_LANGUAGE, ELECTIVE, VOCATIONAL_THEORY, VOCATIONAL_PRACTICAL, ENTREPRENEURSHIP or OTHER. Rows without a role retain the existing elective and language classification. Vocational roles classify slots only. They do not implement a component conversion formula.
6. Attach each subject with a positive integer totalMark. Use isCompulsory to require a particular slot. The existing isOptional flag remains available for display. A false value alone never forces a selection. Use includeInQualifyingTotal for the aggregate numerator and denominator. Eligibility and index calculations see the same selected subjects. See [extra electives and choice limits](extra-electives.md).
7. Preview with SETTINGS view permission at `GET /academic/admin/boards/:boardId/streams/:streamId/preview`. Compare with `GET /academic/application/:boardId/sections?streamId=2` using the same stream. Review every supported combination before opening applications. Students submit sectionSubjectId and obtainedMarks. Per-slot maxMarks is optional and must agree if sent. Submitted aggregate totals are checked.
8. Use codes in course rules. Example eligibility is `{"in":["MATH",{"var":"subjectsStudied"}]}`. An optional index term is `{"var":["subjectMarks.MATH",0]}`. The legacy tieBreakerSubjectName field now stores a canonical code. Review open CAP courses against the approved subject list.

## Upgrade an existing installation

1. Back up MySQL and rehearse on a restored copy. Stop writers, disable schema synchronization and confirm the existing schema includes subjects.subject_code with a unique constraint. This incremental migration assumes the existing academic tables. It cannot initialize an empty database.
2. Review pending migrations with `npm run migration:show` and apply the reviewed set with `npm run migration:run`. MySQL DDL may commit independently. The migration preserves zero-minimum sections as optional. New active flags default to true. Review any placeholders or retired mappings already in the database.
3. Export DB_HOST, DB_NAME, DB_USER and connection credentials for the target. From the repository root run the following dry run.

```sh
node -r ts-node/register/transpile-only -r tsconfig-paths/register scripts/upgrade-course-rules.cjs
```

4. Compare the proposed data with the subject seed and docs/course-rule-changes.json. Resolve conflicting codes, custom rules, missing group assignments and unknown tie-breakers manually. The tool recognizes both previous seeded rule states. It does not approve board equivalences or remove existing subjects.
5. Append `--apply DATABASE_NAME` to the dry-run command with the exact target database name. Re-run without the flag and expect no changes. Restart all API workers together. Never serve old name rules with the new evaluator.
6. Check representative transcripts and compare existing saved indices, eligibility, priorities and tie-breakers before running allotment. The upgrade does not rewrite saved applicant scores or published outcomes. Reconcile affected records under university supervision. Verify any non-1200 VHSE transcript separately. The evaluator rejects that case pending approved conversion.
7. Roll back code and data together from the backup if needed. Reverting the schema alone cannot restore prior JSON rules.

## Local regression tests

Run `node -r ts-node/register/transpile-only -r tsconfig-paths/register test/phase-three.cjs` and repeat for course-rules.cjs, phase-one.cjs and phase-two.cjs. These use fixtures, not a running database.
