# Phase 8 — College reporting and admission

Apply the AdmissionReporting1798700000000 and CategoryClaimRejection1798800000000 migrations before using these routes. These add the reporting fields and a category rejection flag. The flag defaults to false. Previously overwritten categories require manual reconciliation against original records. Do not send payment details. Phase 8 neither verifies nor records payment.

All paths below are relative to the existing API prefix. Use authenticated POST requests unless marked GET. Round, application, memo and option IDs are UUIDs.

## Normal admission

1. The administrator sets start and end dates for a real round, publishes the allotment and calls `admission/rounds/:roundId/open` within that window. The end time is exclusive. Trial rounds do not accept reporting.
2. The assigned college checks the student and original documents. Complete the existing recognition review when the student's board requires it. Record a successful check through `admission/rounds/:roundId/applications/:applicationId/verify` with optional `remarks`. For a defect, follow the next section.
3. The student calls `admission/rounds/:roundId/applications/:applicationId/decision` with `{"decision":"TEMPORARY"}` or `{"decision":"PERMANENT"}`. First preference requires permanent admission. Permanent admission ends further participation for that application.
4. A temporary admission protects the seat and keeps higher preferences available. To cancel selected higher choices, the student calls `admission/rounds/:roundId/applications/:applicationId/cancel-higher-options` with `{"optionIds":["<option UUID>"]}`. The cancellation applies to subsequent upgrades. It does not change the options used to approve rankings. To stop all upgrades, choose permanent admission during reporting.
5. A retained seat carries the college check forward. An upgrade needs verification by the new college and a fresh decision.

## Invalid documents

The assigned college calls `official-documents/college-defect-memos`. For a disputed benefit issue one memo with one item per claim. Omit `claim` for ordinary document defects. For a recognition certificate use `official-documents/allotments/:allotmentId/recognition-defect-memo` after recording the recognition decision.

```json
{
  "applicationId": "<application UUID>",
  "allotmentId": "<allotment UUID>",
  "dueDate": "<future ISO date and time>",
  "claim": "CATEGORY",
  "items": [
    {
      "documentType": "caste_certificate",
      "defectCategory": "EXPIRED",
      "staffNote": "Upload a valid caste certificate."
    }
  ]
}
```

- The student can GET `official-documents/defect-memos/application/:applicationId` and `official-documents/defect-memos/:memoId/pdf`.
- The student uploads a replacement as multipart `file` to `official-documents/defect-memos/:memoId/items/:itemId/rectify`.
- An administrator or section staff member with document approval permission reviews it at `official-documents/defect-memos/:memoId/review` with `{"items":[{"itemId":"<item UUID>","decision":"APPROVED"}]}`. Use `REJECTED` for invalid proof. All items need approval for normal clearance.
- If resolved before reporting closes and the allotment is still awaiting admission, the college repeats verification and the student submits a decision.

## Closing and reconsideration

After the deadline, the administrator calls `admission/rounds/:roundId/close`. Remaining offers with unresolved defects are classified as verification rejections. Other unconfirmed offers are recorded as non-reporting. Both release the seat to the same round, course and quota. The response gives `released`, `rejected` and `nonReported` counts. A second close is blocked. Non-reporting excludes the application from further regular rounds (prospectus page 27).

A student rejected for documents can request another chance through `admission/rounds/:roundId/applications/:applicationId/reconsider` after reporting closes. This does not restore the released seat. Before the next run, resolve every outstanding memo.

- For valid replacement proof use the upload and review steps above. Staff can reopen expired or escalated memos after a request through `official-documents/defect-memos/:memoId/reopen` with a future `dueDate`. The original PDF remains the record of the original deadline.
- If the student cannot prove a benefit, authorized staff can call `admission/defect-memos/:memoId/remove-claim` with `{"claim":"NCC","reason":"Certificate could not be validated"}`. The claim must match the original memo. Supported values are `CATEGORY`, `PWBD`, `EWS`, `NCC`, `NSS`, `SPC`, `SCOUTS` and `EX_SERVICE`. CATEGORY keeps the original category, caste, religion and separate claims. While the category claim is rejected, eligibility and rankings use GENERAL. Staff can reopen the category memo and review a replacement certificate. Approval restores the original category for evaluation. The rejected certificate remains recorded.
- Claim removal or restoration reevaluates only that application's active options. Review the affected courses and regenerate and approve changed rankings using the existing process before allotment. Reconsideration alone gives no priority or guarantee of a seat.

## Verification before deployment

Use a staging MySQL database to test the migration, staff permissions, a real PDF and file upload, simultaneous decision and closing requests, and a full second round with an upgrade. The automated tests use mocked storage and repositories.
