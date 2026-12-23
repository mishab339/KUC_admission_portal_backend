# Phase 2 • UG CAP application submission

This implementation covers the standard applicant flow with the existing shared configuration. It adds no tables. Keep the existing API prefix and bearer authentication.

## Applicant flow

1. Enable the application_registration window. Missing, disabled and expired windows block registration and ordinary writes. Both endpoints of the time interval are inclusive. A closed window still allows reading readiness and retrying a successful submission.
2. Register through POST /application/register and verify the email. The old feeCategory field is optional and ignored. The initial general category is provisional. After reservation submission the server derives the category from the stored claim. Evidence verification and payment reconciliation remain separate.
3. Complete personal details and reservation, then academics. POST /application/initialize/academics checks the number without creating an incomplete row. Keep the number in the form and send it again with the marks. Both academic submission routes use one transaction for summary and marks. Existing completed academic records require correction rather than an additional transcript.
4. Upload a photo and signature. Use either POST /application/applicant/options or POST /applicant-option/submit-option. Both write the same active choices. Supply 1–20 distinct active CAP offerings with consecutive priorities starting at one. Wait for the index jobs to finish. Saving again retries missing results.
5. GET /application/readiness returns applicationNumber, status, submittedAt, isLocked, isFrozen, registrationOpen, canEdit, canSubmit, blockers, feeCategory and feePaid. Display blockers before asking for the declaration. The status here uses enum names. The existing application detail route retains numeric enum values. canEdit indicates the application-level draft gate. Completed sections can have stricter rules.
6. POST /application/submit accepts only the declaration body shown below. The server loads the signed-in applicant, locks the application row and checks readiness again. A successful response includes applicationNumber, status, submittedAt, isLocked and isFrozen. Show this confirmation after submission. Retrying the same submitted application returns the original confirmation.

```json
{ "declarationAccepted": true }
```

Invalid declarations return 400. Closed windows return 403. Incomplete applications return 409 with blockers. An absent UG application returns 404.

## Release dependencies

- Payment confirmation must come from a trusted settlement process. The repository currently has no producer for isApplicationFeePaid. New applications therefore remain drafts until payment integration is available. The client cannot mark a fee paid. Reconcile legacy fee categories before launch.
- The submission check consumes stored eligibility and index results. It does not correct the underlying formula and normalization defects identified in the audit. It requires a valid result for every active preference. Non-CAP-only applications and multiple elective combinations need separate handling.
- A submitted application stays locked. Only an approved option ticket during the option_edit window permits the correction route to modify choices. Frozen applications cannot use that exception. Corrections still change live choices. Proposed edits, expiry recovery and rank invalidation remain Phase 8 work. Close outstanding edit sessions before generating lists.
- Both rank queries require paid, locked, timestamped submitted or verified records and exclude unlocked option tickets. Run fresh lists after deployment. Historical rank selection during allotment remains separate work.
- Test registration and concurrent edits against disposable MySQL and Redis before deployment. Confirm existing status, app_type and current_step columns use the expected numeric strings or enum names. No database migration was applied.

Run focused tests with `node -r ts-node/register/transpile-only -r tsconfig-paths/register test/phase-two.cjs`. These isolate the services using an in-memory transaction substitute.
