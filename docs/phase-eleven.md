# Phase 11 — UG admission reports

All endpoints use GET under /admission/reports. Admin has access to all reports. Section staff need reports.view for reading and reports.export for CSV. College users can view and export only their own records. Applicants cannot access reports.

| Route | What it shows |
| --- | --- |
| applications | University-wide UG applications by status, with application fee paid and unpaid totals. Admin and authorized section staff only. |
| overview | Current admission counts, pending withdrawals and counts by allotment status. Pending withdrawal is included in admitted until approval. |
| rounds | Counts by non-trial round, allotted quota and status. These are current records for each round. Do not add them together to count students because retained seats recur. |
| rounds/:roundId/vacancies | Prepared round inventory, with central allotment and physical vacancy totals, available and occupied seats by quota. |
| students | Latest non-trial allotment per application. Includes unsuccessful outcomes. Filter by status such as PERMANENT_ADMITTED. |
| final.csv | Current permanent admissions only. Close reporting for the latest non-trial round and resolve outstanding offers, temporary seats and pending withdrawals within the requested scope first. |

Except for applications, use collegeId and courseId to filter. Students and vacancies accept page and pageSize (default 50, maximum 200). For example, GET /admission/reports/students?status=TEMPORARY_ADMITTED&page=1&pageSize=50.

Counts are per application, including separate applications under one login. Current reports determine the latest round before filtering by college. A student upgraded elsewhere therefore disappears from the previous college's current list. Vacancies use the seat inventory rather than recounting admissions. The CSV is generated on demand and does not lock or finalize admissions.

Apply the preceding phase migrations, including withdrawal_request, before using these reports. No new reporting tables are needed.
