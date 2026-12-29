# End-to-end implementation plan

Read with the [rule catalogue](prospectus-rules.md), [algorithm](allotment-algorithm.md) and [decision/test register](decisions-and-tests.md). Unless marked P, workflows and architecture here are **design proposals**, not additional university admission rules.

## 1. Product scope and operating model

Deliver four connected workspaces: applicant portal; college admission office; university section staff; university policy/allotment administration. Include a public programme search, approved seat availability, announcements, provisional/final rank publications, help and accessible downloadable forms.

The core flow is:

```mermaid
flowchart LR
  A[Approve cycle rules and offerings] --> B[Register and submit application]
  B --> C[Evaluate eligibility and index per option]
  C --> D[Freeze revisions and seat matrix]
  D --> E[Prepare and review allotment]
  E --> F[Publish offers]
  F --> G[Payment and college document verification]
  G --> H[Confirm admission or record non-reporting]
  H --> I[Approved upgrades and subsequent rounds]
  I --> J[Close cycle and reconcile seats]
  B --> K[Authorized correction request]
  K --> C
```

Use separate route classifications: `CAP`, `COMMUNITY`, `MANAGEMENT`, `SPORTS`, `FINE_ARTS_APTITUDE`, `DIRECT_EXEMPT`, and configured nominee/special routes. Registration eligibility, selection authority and final admission authority must be independently configurable. A route can share the application without sharing the allotment algorithm.

P: B.Com Computer Application at Marthoma Hearing Impaired is CAP-exempt (p.4); fine arts is outside CAP but requires online registration (p.24). Clarify the Marthoma registration exception against the general registration requirement; do not force it through ordinary CAP.

## 2. Architecture aligned to this repository

Use the existing NestJS modular application, TypeORM/MySQL, Redis/BullMQ and separate worker entry point as the starting point. This recommendation follows the checked-in project rather than asserting these are the only suitable technologies.

| Module boundary | Responsibilities |
|---|---|
| Identity and access | Applicant identities, staff MFA, sessions, scoped permissions, account recovery |
| Admission cycles | Academic year, policy versions, deadlines, routes, round definitions |
| Academic masters | Board/scheme/stream/sections/subjects, equivalences and normalization |
| College offerings | Institution type, minority status, affiliation, programme/batch/funding/capacity |
| Applications | Revisioned personal/academic data, claims, options, submission snapshots |
| Documents | Private files, scan state, verification, expiry and evidence links |
| Rules | Deterministic eligibility, index, tie keys, fee entitlements and explanation traces |
| Seat matrix | Approved integer capacities, base/additional pools, conversion lineage |
| Ranking | Immutable option-level general/category/special rank snapshots |
| Allotment | Pure calculation engine plus transactional run orchestration |
| Payments | Obligations, attempts, verified receipts, reconciliation and exceptional adjustments |
| Verification/admission | Reporting, checklists, decisions, accepted seat ownership |
| Corrections/appeals | Requests, field patches, review, approval, impact and revisions |
| Publication/notifications | Memos, lists, in-app messages, email/SMS outbox |
| Audit/reporting | Immutable activity trail, protected exports, reconciliation reports |

Keep allocation arithmetic independent of HTTP, database, queue, clock and payment provider. Workers receive immutable snapshot IDs; they must not repeatedly read changing applicant records while assigning seats. Database transactions are authoritative; Redis is not the source of truth for capacity or payment success.

Use deterministic rule operators and allowlisted fields. A JSON rule must be schema-validated, type-checked, tested and approved. Never execute arbitrary JavaScript from an administrator's formula field. AI-generated rules may be drafts, never auto-published policy. No external provider API contract is implemented in this planning work; obtain official SBI e-pay documentation and sandbox credentials when that integration phase begins.

## 3. Set up the admission cycle in dependency order

### Step 1 — Create the evidence-backed policy release

Store document title, year, notification/order number, date, issuing authority, file hash and page/clause. Each rule has an ID, source reference, interpretation, effective interval, scope, author, reviewer and approval state.

Release states: `DRAFT → VALIDATED → APPROVED → ACTIVE → SUPERSEDED`. An active release is immutable. A new order creates a new version and an impact report; it does not edit the historical release. Establish precedence explicitly: applicable amendment/order over the earlier baseline only within its scope. Do not treat upload time as legal precedence.

### Step 2 — Configure institution and offering masters

Import Annexure I pp.31–43 into a staging table; double-review college/programme/batch/seat counts. Verify against affiliation and capacity orders before publication. Preserve original names and map aliases to stable IDs.

Required offering fields:

```text
cycleId, collegeId, programmeId, batchId, fundingType,
institutionCategory, minorityStatusVersion, managementCommunityId,
districtId, talukId, affiliationOrderId, affiliationValidFrom/To,
sanctionedBaseSeats, eligibilityRuleVersion, indexRuleVersion,
tieRuleVersion, reservationPolicyVersion, feePolicyVersion,
admissionRoutes, approvalStatus
```

Keep an aided college's unaided programme distinct from its aided programmes. Keep additional batches distinct: the annexure has multiple same-programme batches. Do not use `(collegeId, programmeName)` as a unique key. Women's-college admission restrictions and treatment of transgender applicants need an explicit policy; do not infer enforceable criteria from a name alone.

Disable offerings missing affiliation, capacity, eligibility or index rules. A missing seat count is not zero and must not silently inherit a neighbouring programme's capacity.

### Step 3 — Configure board, qualification and subjects

Use the hierarchy:

```text
Board → Qualification scheme/version → Stream → Transcript sections
      → allowed subject/role combinations → mark components/maxima
```

Canonical subjects are distinct from board subject codes. A board mapping includes code, display name, effective years, stream, role (`ENGLISH`, `ADDITIONAL_LANGUAGE`, `ELECTIVE`, `VOCATIONAL_THEORY`, etc.), theory/practical/internal maxima, aggregate inclusion and normalized target. Examples: Accountancy may map to Accounting only with approval; Computer Application, Computer Science, Informatics Practice and IT must not automatically collapse because eligibility and index lists differ.

Support a combined Biology subject and separate Botany/Zoology transcripts only through approved equivalence rules. Preserve every raw component and original grade; derived marks must reference the conversion table used.

Configure each programme as four separate rules:

1. Academic eligibility: pass, stream, subject predicates, percentage and relaxation.
2. Base index: total and subject/fixed weights.
3. Global/offering-specific additions and deductions.
4. Tie comparator, including the programme's subject key.

Example draft configuration:

```json
{
  "programme": "MATHEMATICS",
  "cycle": "2025-26",
  "source": {"page": 17, "section": "7.A.1"},
  "eligibility": {"passRequired": true, "stream": "SCIENCE", "allSubjects": ["MATHEMATICS"]},
  "index": {"base": "NORMALIZED_TOTAL", "subjectTerms": [{"subject": "MATHEMATICS", "factor": "1"}]},
  "tie": ["INDEX_DESC", "MATHEMATICS_DESC", "ENGLISH_DESC", "DOB_ASC"],
  "unresolvedTieAction": "POLICY_REVIEW",
  "status": "DRAFT"
}
```

This is illustrative configuration, not a deployed contract or an approved rule seed.

### Step 4 — Configure claims and evidence

Separate `socialIdentity`, `reservationEntitlement`, `feeConcession`, `eligibilityRelaxation`, `bonusClaim` and `nomination`. A candidate can have several facts while being assigned only one seat. Store declared/verified/rejected/expired states for each claim, its evidence and the applicable purpose. A generic `category = OEC` field cannot express all of this safely.

Import Annexure II(a–e) separately with aliases and geographical qualifiers. Define required issuer, validity, date against which validity is checked, accepted alternate documents and verifier role. Never infer EWS eligibility from an income field alone.

### Step 5 — Approve integer seat matrices

Create base pools and additional pools separately. Define capacity source, applicable route, selector, conversion policy, reserved category, sanction order and integer count. Validate base totals, management/community splits, minority exclusions and all special-pool scopes. Preserve origin quota after conversion.

### Step 6 — Configure time windows

Separate initial registration, management-only registration, SAY/supplementary registration, data editing, option editing, correction submission, correction approval/application, rank objections, college reporting, payment, sports objections, conversion stages and final closure. Publish timezone as Asia/Kolkata; store instants in UTC. Establish exact cutoff semantics, including a form opened before but submitted after the deadline.

Do not hardcode a maximum number of options or number/dates of rounds from another university. None is supplied here. A configurable value requires an approved schedule or rule.

## 4. Student application workflow

### Data capture sequence

1. **Account:** verified contact, recovery method and consent/privacy notice. Rate-limit OTP, prevent account enumeration and support accessible recovery. Shared family phone numbers must not automatically imply duplicate applicants.
2. **Identity/profile:** name as certificate, DOB, photo, declared gender, addresses, nativity, district/taluk and guardian details. Keep locality evidence distinct from correspondence address.
3. **Route:** CAP or later management-only as permitted; explain exclusion from CAP for the latter. A CAP registration can also serve management applications (p.8).
4. **Qualification:** board, scheme, year, register number, result/pass date, stream, attempt history, SAY/betterment flags, equivalence evidence.
5. **Subjects and marks:** raw/max marks, components, roles, grades and selected elective set. Show normalized results and errors. Do not allow applicant editing of derived totals/index values.
6. **Claims:** reservation, special routes, bonus, service, locality, concession with evidence checklist. Explain irreversible mandatory-claim submission constraints before confirmation.
7. **Programme search/options:** eligible college–programme–batch choices; display route, fee category, affiliation, provisional eligibility and missing evidence. Preserve user preference order, prevent duplicate identical options and distinguish different batches. Server rechecks every choice.
8. **Preview:** all raw data, claims, elective variant, option order, fees, declaration and warning about post-deadline changes. Applicant confirms the exact revision.
9. **Registration payment:** authoritative invoice, verified server payment status, retry/reconcile behavior. The exact pay-versus-final-submit sequence is a configurable university workflow.
10. **Submit:** atomic revision lock and unique application number, receipt, submission timestamp and downloadable application. Submission requires the approved completion/payment conditions; an email success message is not submission evidence.

### Separate state dimensions

Avoid one enormous status enum. Use:

| Dimension | Example states |
|---|---|
| Application | DRAFT, SUBMITTED, WITHDRAWN, CANCELLED |
| Evidence | DECLARED, PENDING, VERIFIED, REJECTED, EXPIRED |
| Payment obligation | UNPAID, PENDING, SETTLED, DISPUTED, EXCEPTION_RESOLVED |
| Evaluation | VALID, INELIGIBLE, BLOCKED_MISSING_DATA, BLOCKED_POLICY |
| Allotment offer | DRAFT, PUBLISHED, ACCEPTED, EXPIRED, SUPERSEDED, CANCELLED |
| Admission | NOT_REPORTED, REPORTED, VERIFICATION_PENDING, CONFIRMED, WITHDRAWN, REVOKED |
| Round participation | ELIGIBLE, FROZEN, UPGRADE_ALLOWED, REGULAR_EXCLUDED, NOT_APPLICABLE |

P: an applicant who does not take admission on the prescribed date is excluded from further regular allotments. The precise distinction between fee payment, reporting and admission must follow the round notification; do not replace it with an invented single timeout.

For multiple permitted elective applications, share `personId` but preserve separate `applicationId`, fee and selected academic variant. Obtain the cross-application allocation policy before live allotment; never accidentally award multiple final admissions to one person.

## 5. Eligibility and index evaluation service

Input: immutable application revision + offering revision + policy release + evidence cutoff + round route.

Evaluation stages:

1. Validate complete recognized qualification and raw marks.
2. Resolve board/subject mappings; return a blocking reason for unknown values.
3. Compute exact qualifying total, normalized subject marks and aggregate percentage.
4. Evaluate pass, stream and subject prerequisites.
5. Apply approved category relaxation and only eligibility-authorized bonuses; keep eligibility calculation distinct from ranking calculation.
6. Compute programme index terms and verified/provisionally permitted bonuses/locality/deductions.
7. Produce eligible seat-pool memberships and tie keys separately.
8. Persist inputs' version IDs, result, per-term trace, evidence status and source rule references.

Example output explanation: “Eligible for Physics because recognized qualification passed and Physics studied; total 960, Physics 170, district 10, attempts deduction 10; index 1130.” If a term is unresolved, return `BLOCKED_POLICY` rather than a plausible number. Do not silently fall back from an invalid formula to total marks.

Store rational numerator/denominator or suitably exact decimal values with explicit comparison rules; retain the exact inputs to reproduce recurring fractions. Do not rank on a rounded display string or JavaScript floating-point equality. The service must distinguish zero from absent, failed, withheld and invalid.

## 6. Correction requests and appeals

P: the prospectus restricts post-submission mandatory-claim changes and late details (pp.8,27). It does **not** establish a general right to edit after submission. The following is a request/review system, with application of changes gated by an authorized university rule/order.

### Field classes

| Class | Examples | Required behavior |
|---|---|---|
| Contact/non-merit | Phone, email, correspondence spelling | Verify identity/contact; never let address editing silently change locality entitlement |
| Merit-affecting | Marks, DOB, subject, attempts, stream, district/taluk entitlement | University review, impact preview, approved authority; recalculate dependent results |
| Mandatory claim | SC/ST/SEBC/EWS claim additions/changes | Applicant change blocked under p.8; only a specific lawful university exception/order can authorize processing |
| Evidence-only | Replacement clearer certificate | Verify whether the underlying original claim changes; preserve both file versions |
| Options | Add/remove/reorder offerings | Dedicated authorized option window; versioned option set; no general unrestricted unlock |
| Post-publication | Any change affecting rank/offer | Separate appeal/adjudication with affected applicants and publication consequences |

### Request state machine

```text
SUBMITTED → TRIAGED → UNDER_REVIEW ↔ NEEDS_INFORMATION
UNDER_REVIEW → REJECTED
UNDER_REVIEW → RECOMMENDED → APPROVED → APPLIED → CLOSED
SUBMITTED / UNDER_REVIEW → WITHDRAWN
```

`APPROVED` is not `APPLIED`. Store old values, proposed typed patch, evidence, reason, policy authority, requested revision, reviewer, approver, applied revision, affected runs and student notification. Separate a service complaint from a mutation request.

Apply workflow:

1. Authenticate owner and validate submission window/allowed field list.
2. Route to assigned section; staff can seek evidence without editing the source application.
3. Compare proposed changes to original claim and deadline restrictions.
4. Simulate eligibility, index, ranks, fees, options and current admission impact.
5. Independent authorized approver decides; merit changes require an authority reference.
6. In a database transaction lock the application, check expected revision, apply allowlisted patch, create new revision and audit event, and queue dependent recomputation through an outbox.
7. Mark unpublished snapshots stale. Preserve published results; an authorized new run/order handles changes rather than overwriting history.
8. Notify applicant of decision and reasons; provide appeal route/deadline if university policy authorizes one.

Never give a student a broad “edit profile” flag for one requested correction. Concurrent requests for the same field conflict; a correction crossing a cutoff or an allotment freeze requires explicit handling. Rejected tickets do not automatically reopen whenever any message arrives. Publish corrections only through the designated authority, not an individual section clerk's discretion.

## 7. Staff roles and permissions

P: Principal/Head is personally responsible for document and identity verification (p.27); Principal plus Physical Education staff prepare sports lists (p.13). The remaining role structure is a proposed governance model.

| Role | Permitted scope/actions | Must not do |
|---|---|---|
| Applicant | Own applications, authorized edits, options, payments, requests, own results | Read other candidates or set marks/index/payment status directly |
| Helpdesk | Minimal profile and ticket metadata, guidance, routing | Change merit, claims, seats, payment settlement or admissions |
| Section verifier | Assigned cycle/section/college cases; inspect evidence, recommend correction/verification | Approve own merit change, change formulas/capacity, publish runs |
| Section supervisor | Assign cases, review recommendations, approve within delegated field/scope authority | Override prospectus restrictions without an order |
| Academic policy editor | Draft subject mappings, eligibility/index rules, fixtures | Activate own unreviewed rules |
| Policy approver | Approve versioned rules and supporting orders | Silently modify an already-used version |
| College clerk | Own college reporting and checklist, nomination proposals, local receipts | Other college records, university rank edits or final Principal decision |
| Principal / authorized admission authority | Own college final verification/admission decisions; sports/community approvals | Increase sanctioned capacity or override university selection rules |
| Physical Education verifier | Sports evidence and provisional list preparation | General academic scoring or non-sports admission |
| Finance officer | Verify provider reconciliation, investigate discrepancies, approved ledger adjustments | Edit scores/seat selection; fabricate a successful gateway response |
| Allotment operator | Prepare snapshots, run trial/dry runs, inspect diagnostics | Approve policy or publish own run unilaterally |
| Allotment publisher | Review signed run summary and publish approved version | Recompute or alter rows while publishing |
| Auditor | Read-only scoped evidence/audit and approved masked exports | Mutations or unrestricted document harvesting |
| Technical administrator | Infrastructure, account lifecycle and emergency support | Automatic academic-policy or admission authority merely from being admin |

Permission design: `resource.action + cycle + college/section + field scope + case assignment + expiry + purpose`. Include specific actions such as `correction.recommend`, `correction.approve`, `correction.apply`, `rule.approve`, `allotment.prepare`, `allotment.execute`, `allotment.publish`, `seat.convert`, `admission.confirm` and `export.sensitive`.

Enforce both route-level and record/field-level checks in backend services, queued jobs and downloads. Deny by default. A UI-hidden button is not authorization. Revocation invalidates cached grants; no self-granting privileges; delegation is time-bounded and audited. Emergency access needs a reason, expiry and review, and must not silently waive admission policy.

## 8. Payment and admission completion

Maintain immutable fee obligations by cycle/application/fee type/version. Separate gateway attempts from obligations: multiple failed attempts may exist, but only one settlement is credited. Use integer paise, server-generated amount/order IDs, provider verification, idempotent webhooks and scheduled reconciliation. Never trust the redirect URL or a screenshot as settlement proof.

Handle timeout, pending payment, late callback, duplicate callback, wrong amount, wrong application, success after deadline, double debit, changed fee category, refund/chargeback and provider outage. Non-refund rules do not justify ignoring duplicate/erroneous ledger entries; resolve these under an approved finance policy.

Admission transaction checks applicant identity, published offer or authorized direct-route selection, reporting window, current seat entitlement, payment condition, document checklist and final authority. Claim rejection triggers documented reassessment; do not silently change a reserved seat to open without confirming rank and available capacity.

Issue admission confirmation and immutable memo/receipt versions with verification tokens that expose only minimal data. Record transfer certificate return and withdrawal acknowledgment where applicable. Withdrawal releases capacity only through a transactional event, and subsequent allocation uses the approved round rules.

## 9. Relational data model and invariants

| Aggregate | Essential tables / records |
|---|---|
| Policy | admission_cycles, source_documents, policy_releases, rule_versions, policy_approvals, windows |
| Masters | colleges, college_category_versions, programmes, offerings, batches, affiliation_orders |
| Academics | boards, qualification_schemes, streams, subjects, subject_aliases, subject_role_mappings, grade_conversions |
| Candidate | persons, applicant_accounts, applications, application_revisions, qualification_attempts, subject_marks, elective_variants |
| Claims | claim_versions, claim_evidence, evidence_verifications, community_entitlements |
| Preferences | option_sets, option_rows with unique position and unique offering within set |
| Fees | obligations, payment_attempts, gateway_events, settlements, reconciliation_cases |
| Seat/rank | seat_matrix_versions, seat_pools, conversion_events, evaluations, rank_runs, rank_entries |
| Allocation | rounds, input_snapshots, allotment_runs, run_results, publication_versions, seat_assignments |
| Admission | offers, reporting_events, verification_checklists, admission_decisions, withdrawals |
| Governance | correction_requests, proposed_patches, reviews, approvals, appeals, audit_events, outbox_events |

Key invariants:

- Every result references exact application/option/policy/matrix revisions.
- One authoritative live seat assignment per person/cycle under the approved multi-application policy; one seat cannot have two live owners.
- Base and additional capacities cannot be exceeded; conversions conserve authorized capacity.
- Submitted revisions and published results are immutable.
- Each provider transaction is credited at most once; applicant cannot set settled status.
- No two active publishers for the same round; promotion uses compare-and-swap on the cycle's publication version.
- No silent cascading deletion of historical applications, claims, evidence references or decisions.
- Enforce invariants with database constraints/transactions, not only controller validation. MySQL uniqueness for live records may need an explicit ownership table or generated key rather than unsupported partial-index assumptions.

## 10. API contract plan

These are **proposed operation families**, to reconcile with existing controllers before implementation; no claim that these paths already exist. Follow the repository's API-engineer skill: settle the contract first, reuse Swagger/OpenAPI and local Postman artifacts, then test meaningful state/permission boundaries.

| Family | Operations | Important guarantees |
|---|---|---|
| Applicant | Create account/application, retrieve own revision, patch draft, submit | Ownership, revision preconditions, immutable submission, idempotent submit |
| Academics/options | List approved mappings, evaluate options, replace option set | Exact schema version, server validation, stable ordering |
| Documents | Request upload, confirm upload, inspect verification | Signed private access, scan state, immutable evidence reference |
| Payments | Create payment attempt, receive callback, reconcile | Signed provider event, authoritative amount, idempotent settlement |
| Corrections | Create request, supply evidence, recommend, approve, apply | Separate permissions, old/new values, revision conflicts |
| Policy/seat | Draft, validate, approve, activate release/matrix | Independent approval and source authority |
| Ranking/allotment | Prepare snapshot, start run, poll, compare, approve, publish | Async run ID, input hashes, stale-run rejection, atomic publication |
| College | Record reporting, verify documents, propose/confirm admission | College scope, offer/capacity check and final authority |
| Public results | Read approved publication | No draft data or private certificates |

Use `Idempotency-Key` for retryable commands and an expected revision/ETag for mutable resources. Return structured errors such as `WINDOW_CLOSED`, `POLICY_UNRESOLVED`, `CLAIM_IMMUTABLE`, `REVISION_CONFLICT`, `PAYMENT_PENDING`, `SEAT_UNAVAILABLE`, `RUN_STALE`. Define HTTP 401/403, 409 conflicts, 422 validation and 202 job responses in the contract. Cursor-page large lists and scope exports; never leak eligibility facts about another applicant through error details.

Keep OpenAPI authoritative for endpoint schemas, with executable Postman examples/assertions synchronized from it. Test upstream payment failures against a sandbox/mock before live use; do not use real payment operations for routine tests.

## 11. Delivery phases and concrete exit criteria

| Phase | Work in order | Exit evidence |
|---|---|---|
| 0. Baseline and decisions | Inventory existing modules; freeze source; catalogue rules; assign policy owners | Traceable rule catalogue, known blockers, no invented production defaults |
| 1. Policy and masters | Cycle/version model; college/affiliation/batch import; subject/board mapping; integer matrices | Double-reviewed masters; every active offering has complete approved configuration |
| 2. Evaluation kernel | Exact normalization; programme rules; bonuses; attempts; tie keys; explanations | Golden cases for every programme rule and every board scheme; invalid/missing rules fail closed |
| 3. Application portal | Identity, drafts, academic entry, claims, options, documents, submission | End-to-end applicant journey; deadline/duplicate/concurrency tests |
| 4. Payments and documents | Gateway sandbox contract, settlement ledger, secure uploads, verification | Callback replay/timeout/reconciliation tests; no duplicate credit |
| 5. Corrections and staff | Scoped grants, case assignment, patch/approval/apply flow, recalculation | No self-approval; no claim-policy bypass; concurrent-edit tests |
| 6. Ranking and allotment | Immutable snapshots, pure engine, route selectors, conversion, run review | Approved tiny-case oracle comparisons; capacity and preference invariants; repeatable runs |
| 7. College admissions | Reporting, Principal confirmation, community/management/sports/fine-arts routes | Complete seat and payment reconciliation across all routes |
| 8. Operations and publication | Outbox notifications, public lists, audit exports, recovery, load tests | Restore drill, worker-crash recovery, atomic publish demonstration |
| 9. Rehearsal and launch | Full dry cycle with synthetic data; policy owner sign-off; staff training | Every blocking decision resolved, critical tests pass, support/runbook ownership assigned |
| 10. Close and archive | Final reconcile, scholarship/academic exports, retention controls | Signed closure report and reproducible archived results |

Do not estimate completion dates without team capacity, frontend scope, integration availability and policy turnaround. The dependency path is policy/masters → evaluation → applications → ranking/allotment → college completion, with payments and permission work integrated before live submissions.

## 12. Operations, privacy and accessibility

Provide keyboard and screen-reader accessible forms, clear validation, saved drafts, low-bandwidth support, accessible documents, regional-language content where required and a staffed assisted-application process with recorded consent. Upload failure must not erase a completed form.

Use private object storage, short-lived authorized document links, file-type/signature validation, malware scanning, upload size limits and encryption in transit/at rest. Restrict sensitive caste/disability/income/identity data and exports by purpose. Do not log full evaluation contexts or documents. Define retention, archival and deletion policy with the university before launch; historical audit needs do not mean unlimited public access.

Operational measures: queue lag, payment-pending age, correction backlog, incomplete verifications, run duration, stale snapshots, capacity violations, webhook duplicates and notification delivery failures. Logs use correlation/run IDs and redacted values. Maintain backups and tested restoration, point-in-time recovery where supported, an incident owner and a publication freeze procedure.

Notification failure does not reverse a committed offer or admission. The portal's published state is authoritative; retry notifications via an outbox. Test deadline load against agreed applicant/option volumes and service objectives, not arbitrary small fixtures alone. Define outage/deadline-extension authority in advance; operators cannot quietly move deadlines.

At closure reconcile each offering: sanctioned base, additional sanctioned seats, converted seats, offered, confirmed, withdrawn and vacant by origin/final quota. Reconcile all registration/admission obligations and provider totals. Export student identifiers, programme/batch, route, verified marks/claims, admission date and curriculum version to the academic system with acknowledged delivery and deduplication.
