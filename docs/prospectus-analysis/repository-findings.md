# Repository mapping and limited inspection findings

This is a targeted source inspection supporting the implementation plan, **not a complete code audit**. No application code was changed and no runtime/integration tests were run for this planning task. Existing file names do not establish that a feature is correct, complete or active in production.

## 1. Existing foundations to reuse

The checked-in package uses NestJS, TypeORM/MySQL, Redis/BullMQ, Swagger, validation libraries and Jest. Relevant existing areas:

| Requirement | Existing location | Next inspection / implementation step |
|---|---|---|
| Applications and qualification | `src/modules/applications`, `src/modules/academics` | Verify revision model, board normalization, elective variants and submission deadlines |
| Programmes and rules | `src/modules/courses`, `src/modules/rules` | Consolidate authoritative rule path; add immutable policy releases and exact arithmetic |
| Offerings and capacity | `src/modules/colleges`, `src/modules/seat-matrix` | Verify funding/batch scope, approved integer quotas and additional-seat separation |
| Preferences | `src/modules/applicant-option` | Verify ordering, duplicates, option revisions and eligibility rechecks |
| Ranking | `src/modules/rank-lists` | Verify exact tie keys, immutable input snapshots and category lists |
| Allotment | `src/modules/allotment` | Identify active engine/service paths; validate policy assumptions before production |
| Corrections | `src/modules/correction` | Distinguish ticket state from approved data mutation; add impact/version controls |
| Staff permissions | `src/modules/section-staffs`, `src/modules/auth`, `src/modules/users` | Trace actual guards and service-level scope enforcement |
| Admission | `src/modules/admission` | Check Principal authority, payment/document gates and transactional seat ownership |
| Windows/documents | `src/modules/system-settings`, `src/modules/official-documents` | Verify deadline precision and version-bound memo generation |

## 2. Concrete findings

### R01 — Deduction summation reads the wrong property

File: `src/modules/rules/services/index-calculation.service.ts`, around line209.

The function pushes deduction objects with `marks: deductionMark`, but reduces `sum + item.mark`. With a nonempty deduction list, `item.mark` is undefined and can yield `NaN`, propagating into the final index. This is a direct source-level defect; the affected runtime path was not executed in this review.

Proposed repair: sum the actual `marks` property, strongly type the breakdown entries and reject non-finite numeric outputs. Regression cases: no deduction, second attempt10, third20, fourth25 and a malformed deduction expression. This is a priority before using calculated ranks.

### R02 — Rule failure can silently fall back to total marks

Same file, around lines113–137. Base formula failures are caught and the function can return `context.totalMark`; invalid/undefined results can also coerce to zero. A missing or broken programme formula must produce a blocking evaluation error, especially for the prospectus's missing formula cases. A plausible total is not a valid fallback policy.

### R03 — Calculation precision and unexplained clamping

Same file, line95: `Math.max(0, Math.round(rawIndexMark * 100) / 100)` rounds the computation to two decimals and clamps negative results. The prospectus does not establish that precision or floor. P.28 specifically prohibits nearest-whole rounding; the broader exact comparison policy still needs approval. Preserve exact computation separately from display formatting and remove unapproved score transformations from ranking.

### R04 — Active global rules are fetched without a visible cycle/release key

Same file, around line51, selects `isActive: true`. This method alone does not bind a calculation to an immutable cycle/rule-release identifier. The full caller/storage path needs inspection. Pass explicit approved version IDs and record them with the result so an amendment cannot silently alter a past rank.

### R05 — Evaluation context is logged

Same file, line70, logs the enriched applicant context, with additional formula/result logging nearby. Review actual fields and remove/redact sensitive context from operational logs. Log evaluation/run IDs and non-sensitive diagnostics instead.

### R06 — Correction reopening condition is always truthy

File: `src/modules/correction/services/correction-request.service.ts`, lines132–134:

```ts
const shouldReopen =
  request.status === CorrectionRequestStatus.FIXED ||
  CorrectionRequestStatus.REJECTED;
```

`CorrectionRequestStatus.REJECTED` is the nonempty string `rejected`, so the expression is truthy even when the status is neither FIXED nor REJECTED. Correctly compare the status on both sides and enforce the permitted transition table. Test messages on SUBMITTED, UNDER_REVIEW, FIXED, REJECTED and CLOSED separately. This review did not modify the implementation.

### R07 — Two permission models need an enforcement audit

`section-staff-permission.entity.ts` defines per-staff module/action grants with constraints and expiry. The inspected `auth/guards/permission.guard.ts` uses a static `ROLE_PERMISSION` mapping and does not itself read those grants/constraints. Other guards/services may enforce them; this review did not trace every route. Verify actual route wiring, college/section filters, revocation and field restrictions before relying on stored grants.

### R08 — Multiple allotment implementations are present

`allotment.module.ts` registers both Gemini-named and Claude-named services; a separate pure engine exists at `allotment/engine/allotment.claude.engine.ts`. Names are not evidence of runtime use or correctness. Identify the authoritative entry point, compare contracts and tests, and version the selected engine.

The inspected pure-engine header describes student-proposing deferred acceptance, a specified pool order and incumbent protection through priority. These are substantive policy choices. Validate overlapping quotas and exact held-pool protection against the approved mechanism; do not assume standard deferred-acceptance guarantees automatically cover all reservations and later-round protections.

## 3. Workspace preservation

At inspection time there was already a modification to `src/modules/allotment/services/allotment-engine.claude.service.ts`. It was left untouched. This task only added analysis documents and PDF extraction/rendering artifacts under `docs/prospectus-analysis`.

Git initially reported an ownership mismatch. Read-only status was obtained with a command-scoped safe-directory setting; no global Git configuration was changed.

## 4. Verification actually performed

- Extracted all55 PDF pages and reviewed all sections/annexures; visually checked key source tables.
- Confirmed61 unique programme-table rows in the derived catalogue.
- Inspected the named source methods and enum/guard definitions; findings above are static evidence.
- Checked documentation files and local cross-links as described in the package verification record.
- Did not run application tests, execute allotment, alter policy configuration, access production data or connect a payment provider. The acceptance-test catalogue is planned verification, not a claim of passing tests.
- `postman status` completed: local resources are initialized; it reports the Codex Postman plugin absent and skills behind. No plugin/skill updates, publication or account changes were needed for this local planning deliverable.

Source PDF SHA-256: `4998ada353a73ca03fd4baecebf1f8d07ddf6140313044223508ad97bfeb98de`.
