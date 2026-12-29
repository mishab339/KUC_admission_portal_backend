# Permanent admission register

Run migration 1799600000000 after the preceding migrations and before starting the updated API, including in development. This table is managed by migration. Pause writes while backfilling. Existing permanent admissions and identifiable permanent exits are imported. Historical confirmation time falls back to verification time and then allotment creation time when missing.

A permanent decision returns admissionId and admissionNumber. The portal uses UG- followed by the application number. An application cannot be re-enrolled after exit under the existing policy. Temporary decisions have no register entry. The student report includes admissionNumber, admissionDate and admissionStatus. The final CSV reads active admissions and includes admissionNumber.

Withdrawal review and exit use the existing routes and transactions. A pending withdrawal occupies the seat. Rejection restores ACTIVE. Withdrawal and cancellation preserve the admission record and link to the original allotment for review history and certificates. The verifying college account is recorded separately from the student's permanent decision.
