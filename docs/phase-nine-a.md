# Phase 9A — Reservation conversion

The [2025–26 prospectus extract](prospectus-analysis/source-extracted.txt#L545) describes vacant seat conversion on pages 9–10. Only the notified SC/ST allotment needs a separate round. Other conversions run inside matching before results are published.

## Setup

Apply the [reservation conversion migration](../src/database/migration/1798900000000-ReservationConversion.ts) and [round settings migration](../src/database/migration/1799000000000-RoundConversionSettings.ts) in order. All three settings default to false. If standalone conversion rounds were created under the previous design, review those rows before deployment. The migration preserves their history and does not relabel them.

For aided backward minority colleges, configure `managingCommunityCasteIds` with university-confirmed active caste IDs before final conversion.

## Admin settings

Create a round with `POST allotment-rounds` or update it with `PATCH allotment-rounds/:id` before publication. For example, a third allotment can use both interchange rules.

```json
{
  "roundNumber": 3,
  "roundType": "THIRD_ALLOTMENT",
  "enableScStInterchange": true,
  "enableSebcRedistribution": true,
  "enableReservationConversion": false
}
```

- `enableScStInterchange` lets ST applicants compete for vacant SC seats and vice versa after ordinary allocation.
- `enableSebcRedistribution` offers unused government SEBC subgroup seats to other eligible SEBC groups by merit.
- `enableReservationConversion` is available only in a supplementary round. It includes both preceding steps to prevent skipping eligible applicants. If SC/ST vacancies remain, an earlier notified special round must have closed reporting or completed in the same academic year. Otherwise publication is blocked and the transaction rolls back.
- Trial and spot rounds do not accept conversion settings. A `SPECIAL_SC_ST` round requires `notificationReference` and automatically includes SC/ST interchange. The university issues the notice externally. The portal records its reference.

Use the usual `POST admin/allotment/rounds/:roundId/execute` with `academicYear`. Reporting and vacancy rollover follow the existing workflow. During each proposal batch the engine selects ordinary winners first and uses only remaining seats for conversion. The special round protects existing holds and offers only eligible SC/ST seats.

## Final priority

Available ordinary merit seats are considered first. Original groups and SC/ST interchange still take priority within the reserved pools. The next priority for remaining SC/ST vacancies depends on the college.

- Government and other aided colleges use OEC, then SEBC, then open merit.
- Aided backward minority colleges first consider eligible applicants from the managing community, then OEC, then SEBC, then open merit.

The portal uses approved general rank to compare applicants across groups. It checks the application's OEC flag independently. Managing community selection requires a matching caste ID, eligibility for community reservation and no rejected category claim.

Self-financing programmes, unaided courses and government educational institutions outside the government/aided split are excluded pending an explicit policy. These runs do not convert sports, KLM, ULM, PwBD, EWS or other special pools. SAY registration and supplementary policy remain separate.

## Reading the result

The existing matching algorithm continues to use each student's preference order. Previously held seats remain protected unless a better preference is awarded.

- `allottedQuota` identifies the group receiving a seat. `convertedFromQuota` stores the original quota on a converted award.
- A non-open conversion occupies the source quota. If the student does not report, that vacancy returns to its source. Open merit conversion moves the seat into the open pool, including when no one takes the seat.
- `seat_vacancies.conversion_log` groups conversions by round, source and destination. It includes the count, round type and timestamp. Retained seats are not counted again.
- Reconcile available plus occupied seats before and after each round. Test a retained seat, an upgrade and a non-reporting release in staging before deployment.
