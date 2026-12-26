# Phase 10 — Withdrawal, cancellation and transfer certificates

Apply migrations 1799300000000-AdmissionExit and 1799400000000-WithdrawalReview and 1799500000000-CourseConductCertificate after the spot admission migration.

1. An admitted student sends POST /admission/allotments/:allotmentId/withdraw with {"reason":"Joining another college"}. The request becomes WITHDRAWAL_REQUESTED. The admission and seat remain active. A pending temporary admission keeps its current seat without upgrades until review. Use the latest allotment ID if it carries into another round.
2. The owning college checks GET /admission/withdrawal-requests. After checking dues it sends POST /admission/allotments/:allotmentId/withdrawal-review with {"requestId":"<request UUID>","approve":true,"duesCleared":true}. To reject, send {"requestId":"<request UUID>","approve":false,"remarks":"Library book outstanding"}. Rejection keeps the admission active. The student may submit a new request.
3. Approval ends the admission, releases the occupied quota and creates or reuses separate TC and CC requests in the same transaction. The admitting college or admin can separately cancel an admission via POST /admission/allotments/:allotmentId/cancel with a reason. Cancellation also initiates both requests. No automatic refunds are made.
4. GET /admission/allotments/:allotmentId/withdrawal returns the review result and certificate IDs and statuses (certificate for TC and courseConductCertificate for CC) for the applicant, owning college or admin. For a previous cancellation or upgrade, request the certificate through POST /official-documents/transfer-certificates/request with the former allotment ID and WITHDRAWAL or TRANSFER as the reason.
5. College or admin issues the certificate through POST /official-documents/transfer-certificates/:tcId/issue with duesCleared true, and dateOfLeaving. Issuance cannot release a seat. Download the issued PDF through GET /official-documents/transfer-certificates/:tcId/pdf.

The prospectus lists TC and Course and Conduct Certificate on page 27. The review procedure is a portal policy. New TCs omit conduct. Previously stored PDFs remain unchanged.

6. For older admissions or upgrades, POST /official-documents/course-conduct-certificates/request with allotmentId to request a CC separately.
7. College or admin issues the CC using POST /official-documents/course-conduct-certificates/:id/issue with {"dateOfLeaving":"2026-06-20","conductAndCharacter":"Good"}. Enter the actual assessment and leaving date. The student can download the issued CC using GET /official-documents/course-conduct-certificates/:id/pdf.
8. Each certificate has its own QR verification link. Admin can revoke the CC using POST /official-documents/course-conduct-certificates/:id/revoke with revokedReason. Revocation preserves the original record and audit history. The TC remains independent.

Withdrawn and cancelled applications are excluded from further allotments. Other applications under the same login remain independent. Frozen spot vacancies block final release until allocation finishes. Recheck concurrent approvals, carry-forward, quota totals, authorization and PDF issuance against a staging database before deployment.

## Withdrawal history

Stop the API and workers and back up the database before running npm run migration:run. Run migration 1799700000000 before starting the updated application. It imports the requests still stored on allotments. Earlier overwritten requests cannot be recovered. The withdrawal status response includes history, newest first. Each application can have one pending request. Rejection keeps the seat and allows a new request. A pending request follows a retained temporary seat to the next round.
