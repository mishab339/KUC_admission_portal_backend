# Phase 4 · Eligibility and index marks

## What changes for a student

The portal checks the course requirements before showing a mark. The same submitted subjects supply the course score and the subject mark used to break a tie. Percentage relaxation affects eligibility only.

For example, a student with 400 out of 500 overall and 80 out of 100 in Mathematics has a converted total of 960 and a converted Mathematics mark of 160. The Mathematics base score is 1120 if the stream and subject requirements are met. An NCC C claim adds 25 in the service group, a government college in the home district adds 10, and the second examination attempt deducts 10. The result is 1145. Claims still require verification.

Saving options starts fresh calculations. Each save has its own request ID so an old background job cannot replace a newer result. Opening completed draft options checks for changed marks and rules. A pending or failed calculation still blocks submission. Save the options again after correcting failed inputs. Submission and completing an approved option edit check the current rules again inside the transaction. Frozen results are left alone when viewed.

## Deployment checklist

1. Back up the database. Test on a staging copy. Pause edits, drain existing jobs and stop old workers before switching versions. Jobs from older versions have no request ID.
2. Review pending migrations with **npm run migration:show** and run **npm run migration:run** against the intended staging database. The migrations 1797700000000-IndexPrecision and 1797800000000-ScoutsCertificate add a calculation request ID, increase score and tie mark storage to ten decimal places, and add a Scouts certificate claim. Old two-decimal values cannot recover lost digits without recalculation.
3. Follow the [guarded course upgrade](course-rule-rollout.md) on existing installations. Review the dry run first. Check that exactly one global rule set is active. The Wayanad condition now uses the college district name and requires matching district IDs. Review custom rules manually.
4. Configure VHSE with one ENGLISH, one ENTREPRENEURSHIP, one VOCATIONAL_THEORY and three ELECTIVE components, each on the supported 200 scale. Exclude VOCATIONAL_PRACTICAL from the qualifying total. Map only approved vocational theory subjects to the COSTUME_DESIGN subject group for the 50-mark fashion award. No approved mapping means no award. Review other grading schemes before use.
5. Add the optional boolean **hasRajyamudraOrNanmamudra** to the reservation form. It must be true together with **hasScouts** for a Scouts claim. Existing records default to false. Review previous claims before publishing. A declaration alone does not prove the student has a valid certificate.
6. Start the API and workers together. Test a new application, a resubmission while a job is running, a failed job retry, and an approved option correction. Compare preview and stored marks, including selected electives. Reconcile existing submitted scores under university review before creating ranks.

## Rules for this implementation

- Section 5.1.1(e) allows bonus marks to help a student reach the minimum. We first convert marks to the common 1,200 scale. NCC gives 15, NCC B gives 20, NCC C gives 25, and Rajyamudra or Nanmamudra gives 15. Only one service award applies. For example, 525 plus 15 reaches 540, exactly 45%. Ranking starts from the academic marks and adds the award once. Other ranking awards cannot make a student eligible.
- In eligibility JSON, aggregatePercent includes the permitted bonus. relaxedAggregatePercent also applies the global category rules. The original academic percentage remains unchanged for the index. Computational Mathematics requires Science and Maths. Its SC and ST branches use 60% and 55% respectively even with PwBD. Other applicants use 70% with applicable relaxation. The global rules use the largest percentage relaxation and give pass minimum priority. They do not add several relaxations together.
- Wayanad ST students applying within Wayanad get 20 plus the ordinary 10 if they qualify for it. District and taluk awards still exclude each other.
- Section 5.1.2 requires students using different sets of electives to submit separately paid applications. Each applicable selection includes the required subject and two other electives. Enter marks for every selected subject. Only submitted subjects are evaluated. An optional subject may contribute zero where the formula allows it. An absent required subject cannot be replaced with a bonus.

## Work needed before opening admissions

### One login, separate applications

1. Let a student start a separate application for a different eligible set of electives. Show the application number, subjects, fee status and submission status in the switcher. Switching does not require another login.
2. Replace the one-to-one user relationship with one-to-many. Migrate existing applications without changing their IDs. Remove the duplicate-user check only after all reads and writes use the selected application ID and check its owner. Never choose the first application by default when several exist.
3. Keep marks, preferences, corrections, receipts and submissions separate. A payment callback must match the application on its original order even if the student switched applications.
4. Check that editing one application leaves the other unchanged. Test two browser tabs, another user's application ID, duplicate payment notifications and competing offers. Prevent one student from holding two seats.

### Certificate checks and reconsideration

- If proof for a claimed reservation or bonus is invalid, the college must issue a defect memo and withhold admission. The decision service blocks unresolved memos. Its controller is not enabled in the app. Verify ownership, college access and payment before enabling it.
- Students should be able to request consideration in the next round. Handle that request separately from non-reporting. If a student supplies a valid replacement, staff verify it and retain the claim. Otherwise staff remove the unsupported claim and record the reason. Recheck every affected reservation, bonus, fee, course eligibility and index mark. Regenerate the affected rankings before the next round. Never carry forward an allotment based on invalid proof. A request does not guarantee a seat. The request and re-entry workflow is pending.

## Decisions for university review

- Section 7 lacks the Interior Designing formula. The generic Social Science entry needs mapping to a specific course. Both are closed in the seed and guarded upgrade. Afsal-Ul-Ulama remains closed pending its formula.
- Confirm the accepted precision and tie policy. Ten decimal places reduce accidental ties but are not exact rational arithmetic.
- Validate participation, NCC attendance, certificate issuers, qualifying passes, board recognition and special qualifications before publication.

## Automated checks

Run from the project root in PowerShell.

~~~powershell
node node_modules/typescript/bin/tsc -p tsconfig.build.json --noEmit --incremental false
node -r ts-node/register/transpile-only -r tsconfig-paths/register -e "for (const name of ['phase-one','phase-two','phase-three','course-rules','extra-electives','phase-four']) require('./test/'+name+'.cjs')"
~~~

The course matrix checks a hand-calculated positive example for every open seeded CAP course. The other tests cover selected boundaries, ineligibility, award exclusions, board conversion and stale results. Staging still needs a real MySQL and BullMQ exercise.
