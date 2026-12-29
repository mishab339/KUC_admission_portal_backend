# UG course rule rollout

Course.eligibilityRule must return a boolean and Course.indexRule must return a finite nonnegative number. Both are required for active open CAP courses. Manual and AI-assisted writes use the same structural checks. Supported operations include var, if, in on lists, boolean operations, comparisons, min, max and arithmetic. Use explicit numeric defaults only for legitimately optional marks. Subject names inside variables still require master-data review. Type validation cannot establish policy correctness.

The [updated course records](course-rule-changes.json) show each changed field before and after. The Afsal-Ul-Ulama index cell is blank on p.22. The updated seed closes that programme pending an official formula. Existing global SC, ST, PWBD and SEBC relaxation rows need their missing conditions populated.

## Existing installations

1. Test on a restored staging database. Back up the database and pause application writes, index workers, ranking and allotments. Check the configured host and schema. Export DB_HOST, DB_PORT, DB_USER, DB_PASSWORD and DB_NAME explicitly because the project data source also loads development environment files.
2. Run the following from the repository root. The default mode reads and validates existing UG courses. It refuses conflicting custom changes. Review the printed keys and compare local rules against the prospectus before applying.

   ```powershell
   node -r ts-node/register/transpile-only -r tsconfig-paths/register scripts/upgrade-course-rules.cjs
   ```

3. To commit reviewed changes append `--apply DATABASE_NAME` with the actual schema name. Run the dry run again. Expect no changes. The tool updates matching existing rows only. It neither inserts missing courses nor overwrites custom conflicting formulas. Avoid the general course seeder on an existing installation because it also updates other columns.
4. Follow the [Phase 4 deployment checklist](phase-four.md). Restart the API and workers together. Saving options now queues fresh scores, even when the order stays the same. Reconcile existing locked results separately before publication. The upgrade does not rebuild published decisions.

## Policy and data review

- Confirm which streams count as Science, which Mathematics qualifications are major subjects, and verify pass and recognition separately. The academic record lacks reliable flags for those distinctions.
- The evaluation context uses the saved total on a 1200 basis and subjects on a 200 basis. Confirm components for VHSE and additional electives. VHSE totals outside the supported 1200 scheme require review. The code cannot establish the correct component mix from the denominator alone.
- Verify isElective and language flags on existing slots. Confirm Accountancy as Accounting, Computer Applications as Computer Application, Informatics Practices as Informatics Practice and the p.23 commerce list for BBA. Confirm the seeded maximum-of-alternatives policy.
- The current interpretation uses five percentage points for SEBC and the explicit Computational Mathematics SC/ST cutoffs. Confirm these and evidence for reservation, NCC and locality before release. The Wayanad district identifier, VHSE fashion specialization, benefit stacking and bonus-assisted eligibility require further validation. Restrict affected offerings until resolved.
- The focused tests use synthetic fixtures. Run `node -r ts-node/register/transpile-only -r tsconfig-paths/register test/course-rules.cjs`.
