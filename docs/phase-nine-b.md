# Phase 9B — SAY registration and supplementary allotment

The [prospectus](prospectus-analysis/source-extracted.txt#L187) allows students who pass the current year's SAY examination to register before supplementary allotment. Section 7.4 counts additional appearances when calculating deductions. Betterment is excluded.

## Before registration

Apply the [SAY migration](../src/database/migration/1799100000000-SayExamination.ts). Existing records default to false. The migration does not identify earlier SAY submissions.

The administrator closes regular registration and creates a separate window with `PUT system/admin/windows`. Use the actual university dates. This example illustrates the request format only.

```json
{
  "key": "supplementary_registration",
  "label": "Supplementary registration",
  "startsAt": "2025-07-01T09:00:00+05:30",
  "endsAt": "2025-07-08T17:00:00+05:30"
}
```

Use non-overlapping dates. Regular registration takes precedence if both windows are open. Existing submitted applications stay locked. This window does not grant permission to edit previously submitted options.

## Student steps

1. Use the existing registration, personal details and reservation screens. An existing editable draft can continue. A new account alone does not qualify for allotment.
2. Use `POST application/submit/academics` or `POST academics/ug`. Submit the complete updated passing marksheet through the existing subject-mark fields. Add the following values to the existing academic request for a student who passed on their second appearance.

```json
{
  "isSayExamination": true,
  "hasPassedSay": true,
  "passingMonthYear": "06/2025",
  "numberOfAppearance": 2
}
```

3. Keep the actual examination type, board and stream. Count actual attempts including SAY. The result month cannot be in the future and must belong to the year in which the supplementary window starts, using Indian time. The pass confirmation is the student's declaration. The college must verify the result against the marksheet.
4. Upload the usual documents, submit eligible options, and complete the existing registration payment requirement. Check `GET application/readiness` for the active `registrationWindow` and blockers. Use `POST application/submit` with the existing declaration.

## University steps

- Close supplementary registration. The supplementary allotment cannot execute while the window is open.
- Complete outstanding corrections and reconsideration reviews. Regenerate and approve affected rankings using the existing services. The rank calculation and tie-breaking rules are unchanged.
- After previous reporting closes, run a `SUPPLEMENTARY` round with the existing vacancy and allotment endpoints. The first year in `academicYear` must match the SAY passing year. Use the [Phase 9A settings](phase-nine-a.md) for any permitted conversions.
- Previously eligible applicants still compete under the existing rules. SAY applicants receive new offers only in matching supplementary rounds. Existing temporary holds remain protected. Permanent admissions and unresolved verification cases stay excluded.

Eligible students can register during supplementary registration even if they missed regular registration. Only students who passed through SAY need to declare a SAY result.
