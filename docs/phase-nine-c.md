# Phase 9C — College spot admission

This is the portal's college attendance procedure. Confirm it against the university spot notification before use. The prospectus does not specify this workflow.

1. Apply migration 1799200000000-SpotAdmission. Create a SPOT_ADMISSION round and prepare vacancies after the prior round closes. Set reporting dates after attendance.
2. Admin publishes the attendance window with PUT /spot-admission/:roundId/window and ISO dates startsAt and endsAt. Use an explicit time zone. Published vacancies cannot be regenerated.
3. During this window, GET /spot-admission/:roundId/vacancies lists available seats by course and quota.
4. College staff check the student's identity in person. For each requested course at their own college, PUT /spot-admission/:roundId/courses/:collegeCourseId/attendance/:applicationId with {"present":true}. Use false to correct mistakes before closing. Only existing active ranked choices qualify.
5. GET /spot-admission/:roundId/courses/:collegeCourseId/merit-list lists attendees by approved general rank. Check the list before closing. Once attendance closes, PUT /spot-admission/:roundId/courses/:collegeCourseId/confirm confirms the entire list. Staff cannot select individual winners.
6. After all participating courses confirm, the admin publishes the combined result using POST /admin/allotment/rounds/:roundId/execute with academicYear. This resolves competing offers using existing preferences, approved category rankings and vacancies. Existing holds remain protected. No automatic quota conversion is enabled. If rankings change after attendance, publication stops for review.
7. Open reporting and use the existing college certificate verification, defect memo and admission decision process. Attendance alone does not grant admission.
