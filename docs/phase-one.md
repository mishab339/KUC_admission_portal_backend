# Phase 1 rollout and API changes

This change reuses the existing user, staff and grant tables. No migration or annual configuration is required. Review the role restrictions before deployment. The earlier code audit describes the pre-change repository.

## Client changes

1. Send email, name, password and optional phoneNumber to POST /auth/register. Remove role, collegeId, designation and sectionName. Unknown fields are rejected. The applicant registration flow retains its own request format.
2. Check verificationSent on the applicant response or data.verificationSent on the generic registration response. Save the returned applicationNumber on applicant registration. A failed email attempt leaves a pending account. Use POST /auth/resend-verification with email. Avoid registering twice.
3. Submit the emailed code as token to POST /auth/verify-email within 24 hours. A resend replaces the previous code. Existing pending users need a new code. Password reset codes expire after one hour. No mobile OTP is sent.
4. Clear existing sessions on rollout. Login and refresh replace the previous token pair for that account. Send the refresh token as a Bearer token to POST /auth/refresh. Serialize refresh requests and replace both tokens together. Reconnect notification sockets after refresh. A password change requires login again.
5. Hide admin controls for applicants, colleges and section users. Handle forbidden responses even if the screen was already open. Staff self-service reads the authenticated staff ID at GET /section-staff/me/permission and GET /section-staff/me/login-history.

## Authorization decisions

| Operation | Required authority |
|---|---|
| User and staff administration, staff grants, allotment runs, rounds, seat matrix, windows, option correction review | Administrator |
| Academic administration | Administrator or active section staff with settings grant |
| Course management | Administrator or active section staff with courses grant |
| Notification creation and editing | Administrator or active section staff with notifications grant |
| Defect memo staff operations | Administrator or active section staff with documents grant. College access is withheld until ownership can be established. Applicants retain their own document routes. |

Grant actions follow view, create, update and delete. Defect review requires approve. Staff must be active and linked to the authenticated user. Expired and revoked grants fail. Date ranges include the start and exclude the end. Global operations reject grants with college, section, department or record limits because they cannot establish those limits. A separate unrestricted grant still authorizes the same action. Replace old grants when narrowing access.

## Before deployment

- Verify MAIL_HOST, MAIL_PORT, MAIL_FROM, MAIL_USER and MAIL_PASSWORD with trusted TLS and distinct JWT signing secrets. Exercise verification, resend, password reset and administrator-created accounts in staging. Staff need administrator activation. College accounts use email verification.
- Review existing privileged users and grants created before this patch. A code change cannot establish that older accounts were legitimately provisioned. Check historical log access and retire exposed credentials.
- Verify the application and worker boot with the migrated MySQL schema. Check concurrent grants, simultaneous refresh, suspended accounts, direct URLs, and real mail delivery. Existing socket connections check expiry but do not continuously poll for account revocation. Private upload storage and broader admission workflow changes remain separate work.
- Run the focused tests from the repository root with `node -r ts-node/register/transpile-only -r tsconfig-paths/register test/phase-one.cjs`. These tests use local substitutes for repositories and email.
