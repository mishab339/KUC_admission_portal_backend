# Allotment algorithm and publication design

**Status: proposed engineering algorithm, not an algorithm prescribed by the prospectus.** The source requires merit, preferences and reservations but does not completely specify how to combine them across rounds. Resolve the [policy decisions](decisions-and-tests.md) before live execution.

## 1. Why a single global merit sort is insufficient

Different programmes use different formulas; district/taluk weightage changes the index by college; special routes have different selectors. Therefore, the portal needs an applicant's rank **at each offering**, not one universal rank.

A one-pass loop over candidates can leave avoidable vacancies or unfair allocations when later candidates displace earlier ones and those candidates need to try other preferences. A college-by-college loop can let one person occupy several seats. Use a preference-aware matching process with explicit seat-pool choice rules.

Recommended starting point: applicant-proposing deferred acceptance with a reviewed offering choice function, then separately authorized vacancy-conversion stages. Its usual stability/applicant-optimality properties apply only when the choice functions satisfy the required substitutability/consistency conditions. Overlapping reservations, coupled capacities, priority classes and held-seat protections can violate assumptions. Do not advertise those properties for the final policy without proof and tests.

## 2. Freeze and validate the input

Create an immutable `RunInputSnapshot` containing:

```text
cycle / round / route / policy release / engine build hash
application revisions and eligibility status
option-set revisions and preference positions
per-offering index, tie keys and pool memberships
approved integer seat pools and origin capacities
previous published admissions and protected seat entitlements
withdrawals, non-reporting exclusions and authorized releases
conversion stage and supporting order IDs
snapshot cutoff, content hash and source publication version
```

Fail preparation if any participating offering has unresolved formulas, capacity, tie rules or category interactions. Reject duplicate option positions, unknown offering IDs, non-finite marks, inconsistent ranks, negative capacities, impossible protected holdings or a missing required payment/submission status. Apply the approved provisional-evidence policy consistently; do not assume every original document has already been physically verified before CAP.

Multi-application candidates are a launch blocker until the university defines how their separate elective applications share preferences and seat ownership. A final cross-person uniqueness check alone is insufficient: suppressing a duplicate award afterwards can harm others' preferences. Resolve identity constraints inside the matching model under an approved policy.

## 3. Rank at each offering

For ordinary academic selection, compare:

```text
(-exactIndex, -approvedSubjectTieMark, -normalizedEnglish, dateOfBirthAscending)
```

Use the programme's approved tie subject/composite. Older DOB is earlier and ranks higher. An unresolved final equality at a decisive boundary blocks publication or invokes an expressly approved tie procedure. IDs may order logs consistently, but must not silently decide admission priority.

Each category list is a filtered/appropriately ordered list of eligible claimants; it is not a substitute for general merit. Reserved-category candidates compete for open seats under the approved open-eligibility rule. Clarify whether relaxation-assisted candidates are eligible for open seats; do not infer this from the category alone.

Keep rank positions and exact comparator keys. A displayed rounded index is not a tie comparator. Different programmes' absolute scores are never compared against one another.

## 4. Offering choice function

For a fixed approved policy, an offering selects a feasible subset of its current candidates and assigns each selected person to one pool.

Illustrative choice function, **only after approval of pool order and open-seat rules**:

```text
choose(offering, candidates, protectedEntitlements, policy):
    allocation = reserve exact valid protected entitlements
    assert protected occupancy fits approved capacities

    available = candidates excluding already protected occupants
    select remaining OPEN capacity by offering academic comparator
        from candidates eligible for OPEN
    mark these candidates used

    for pool in policy.approvedPoolOrder:
        eligible = unused candidates qualifying for this pool
        selected = pool.selector(eligible, remaining pool capacity)
        assign selected to pool
        mark selected used

    assert each person selected at most once
    assert every assignment meets pool eligibility
    assert no capacity exceeded
    return selection and pool assignment
```

This avoids consuming a reserved seat for a candidate who receives open merit under the approved policy. It also prevents a candidate simultaneously consuming SC, PWBD and transgender seats. **The prospectus does not specify a universal precedence for overlapping claims.** The selected pool may affect who else gets admitted; therefore, pool order is substantive policy, not a database iteration detail.

Recompute the full offering choice on relevant proposals; do not merely append a candidate to the first available quota. Protected incumbents must retain a valid exact pool or an approved migration path. Do not give incumbents an artificially high index and let them consume an unrelated open seat.

If the approved choice rules are not substitutable, this simple deferred-acceptance design is insufficient. Use the university's prescribed mechanism or a formally specified constrained allocation method with an explicitly approved objective and priorities. A generic “maximize total admissions” optimization is not automatically equivalent to merit/preference policy.

## 5. First-round matching pseudocode

The following applies to one authorized applicant record per allocation identity and fixed substitutable choice functions. Use deterministic queue ordering for reproducibility, while verifying that it does not affect outcomes under the approved rules.

```text
allocateFixedPolicy(snapshot):
    validate(snapshot)
    holds = empty mapping from offering to selected candidates
    assignment = empty mapping from applicant to offering/pool
    nextPreference = 0 for every applicant
    queue = eligible applicants with at least one active option

    while queue is not empty:
        applicant = queue.pop()
        if applicant has a tentative assignment:
            continue
        offering = next eligible, untried option of applicant
        if no offering exists:
            mark applicant exhausted
            continue
        advance nextPreference[applicant]

        oldHeld = holds[offering]
        newHeld = choose(offering, oldHeld union {applicant}, fixedPolicy)
        rejected = (oldHeld union {applicant}) minus newHeld

        holds[offering] = newHeld
        synchronize assignment and pool labels for all newHeld
        clear assignments for rejected applicants
        enqueue rejected applicants who have untried options

    verify complete invariants
    return immutable proposed assignments and explanation trace
```

The algorithm holds tentative seats; it does not publish offers or move money. Every rejection has a trace: ineligible, no capacity, lower priority at quota boundary, or superseded by higher-ranked candidates.

With `E` eligible preference edges, fixed policy and no reopening of proposals, there are at most `E` proposals. Actual runtime depends on the choice implementation: sorting all candidates on each proposal costs more than maintaining ordered sets. Do not claim a universal `O(n log n)` bound for all quota rules. Conversion stages and upgrades add separate work.

## 6. Worked first-round example

Two offerings, X and Y, each have one open seat:

| Candidate | Preferences | Rank at X | Rank at Y |
|---|---|---:|---:|
| A | X, Y | 2 | 1 |
| B | X | 1 | — |
| C | Y | — | 2 |

A may initially hold X, but B ranks higher at X and displaces A. A then proposes to Y and displaces C. Final result: B→X, A→Y, C unallotted. If the input order is shuffled, the fixed strict-ranking result must remain the same.

Reservation example: one open and one SC seat at X. SC candidate A is highest overall, general candidate B next, SC candidate C third. Under open-first selection, A takes open and C takes SC; B does not take the SC seat. A must not consume both seats. This example is independent of unresolved overlapping special-quota rules.

## 7. Subsequent rounds, protected admissions and upgrades

The prospectus does not define freeze/float/slide semantics, automatic higher-option retention or the exact number of rounds. Obtain approved states and consent rules before exposing those controls.

If the approved policy protects a current admission while allowing upgrades:

1. Record the exact held offering/pool and its entitlement; validate it before the run.
2. Freeze candidates who opted to retain admission, according to policy. They do not compete again and their seats remain occupied.
3. Upgradable candidates propose only to strictly preferred active options. Their old entitlements remain protected as fallback while the run is tentative.
4. When a higher option is tentatively accepted, release the old entitlement **within the sandbox matching state**, wake candidates affected by the vacancy and continue until no changes remain.
5. If a tentative upgrade is displaced, the old fallback must remain available or be restored consistently. A simplistic release-on-first-offer can lose a candidate's protection.
6. Implement the full protected-contract choice model, or an approved staged upgrade algorithm; test it against a small independent oracle. Do not bolt protection onto ordinary DA solely by increasing incumbents' rank.
7. Commit final old/new seat ownership atomically on publication or acceptance, according to the university's approved offer model. Never release the real seat before the policy's decisive event.

Example: A holds Y and wants X; X becomes vacant. A upgrades to X, releasing Y; B on Y's approved waiting list may now receive Y in the same authorized run. A must end with one assignment and B cannot take Y before A's release is committed. Failure before publication leaves the prior real-world holdings unchanged.

Applicants who fail the prescribed admission deadline are excluded from subsequent regular rounds per p.27. SAY applicants enter the supplementary route per p.4. Whether no-shows can participate in supplementary/spot admission requires a separate notification.

## 8. Vacancy conversion is a staged policy operation

Never convert a reserved seat merely because it was empty during an intermediate proposal iteration. Finish the current authorized matching stage, then evaluate category exhaustion and notification prerequisites.

P: SC vacancies can go to ST and vice versa. If sufficient candidates are unavailable, notify vacancies in the media and conduct a separate SC/ST allotment. Only after that procedure still leaves seats vacant do the later fallbacks apply (pp.9–10).

| Seat origin / institution | Approved-source fallback chain |
|---|---|
| SC/ST in government/aided other than backward-minority colleges | SC/ST interchange and required separate SC/ST process → OEC Annexure II(c) → SEBC → open |
| SC/ST in backward-minority aided college | SC/ST interchange and required process → management's backward-minority community by merit → OEC → SEBC → open |
| Government SEBC subcategory with no candidate | Other SEBC categories by merit before eventual open fallback; timing/precedence needs approval |
| Sports | Next eligible sports candidate; otherwise remains vacant |
| KLM/ULM | Remains vacant without eligible candidates; ULM +2-before-SSLC internal priority applies |
| Lakshadweep / Andaman & Nicobar / strife-hit | Must not be filled by other candidates |

Self-financing SC/ST residual conversion and several other special-pool conversions are not fully specified. EWS, management/community vacancies and unfilled additional PWBD/transgender seats must not receive a guessed fallback.

Represent conversion as an immutable event:

```text
originPool, effectivePool, quantity, sourceMatrixVersion,
roundStage, authorityOrder, prerequisitePublication,
approvedBy, effectiveAt, remainingOriginCapacity
```

A conversion relabels the allowed use of existing capacity; it must not create extra seats or destroy lineage. Fallback category ranks must be recalculated under the correct eligibility rules. Once capacity changes, rebuild the matching calculation from the authorized stage snapshot so candidates rejected earlier can be reconsidered; do not continue with stale exhausted preference pointers.

## 9. Non-CAP routes and one shared seat ledger

- **Management:** college chooses eligible candidates; CAP registration suffices, later management-only applications are excluded from CAP. All confirmations consume the designated management pool.
- **Community:** college prepares community merit selection with community evidence; no arbitrary management selection disguised as community admission.
- **Sports:** dedicated score/tie pipeline, provisional notice and at least three-day redressal, final Principal-approved list; vacancies stay within sports.
- **Fine arts:** college aptitude marks and approved 50:50 formula, outside CAP.
- **Nominees/special:** only the approved nomination and capacity route; do not assume every special pool is part of CAP.

All routes call the same transactional seat-ownership service. Manual and CAP admissions racing for the same candidate or capacity must be serialized and revalidated. Protect a person's existing admission or execute an authorized transfer rather than silently adding a second one.

## 10. Run orchestration and atomic publication

Run states:

```text
PREPARING → VALIDATING → QUEUED → RUNNING → COMPLETED_DRAFT
         → REVIEWED → APPROVED → PUBLISHED
failure branches: FAILED / CANCELLED / STALE / SUPERSEDED
```

1. Acquire cycle/round execution lease and database fencing/version token.
2. Freeze and hash snapshot; refuse stale policy/matrix revisions.
3. Worker calculates idempotently using `runId + inputHash + engineVersion`.
4. Write results into a draft partition; record diagnostics, capacity summaries, boundary ties and change analysis against previous publication.
5. Independently verify eligibility, quotas, uniqueness, capacities, preferences, conversions and protected holdings.
6. Reviewer sees applicants added/removed/upgraded, every quota's opening/closing capacity and source amendments. Review is of concrete results, not a generic permission to run.
7. Authorized publisher atomically updates the active-publication pointer and seat ownership, or performs the defined atomic offer publication step, after checking source publication/version has not changed.
8. Create memos/public lists and notification outbox entries for that publication version. Reads use one consistent publication.

Cancellation before publication discards a draft, not live admissions. After publication, correction requires a new authorized version; do not delete results to simulate rollback. Worker crashes/retries cannot duplicate assignments or notifications. A lease expiring does not authorize two writers: fencing token checks belong in database commits.

## 11. Required verification before publication

- Every admitted person satisfies the offering's academic and pool conditions.
- Every selected option was valid and present at the applicable freeze.
- Every assignment uses an authorized seat, and no pool/base/additional capacity is exceeded.
- Each person has at most one active admission under the approved identity policy.
- No ordinary reserved seat is used where open-merit assignment is required by policy.
- No unapproved conversion, omitted required SC/ST stage or filled non-transferable vacancy.
- Protected incumbents retain their authorized outcome unless they consented/qualified for a change.
- Exact repeated input gives exactly repeated output; permitted permutations give equivalent outcomes.
- For policies supporting stability, no applicant–offering blocking pair exists under the **same** pool choice function; for other policies, verify their explicitly approved objective instead.
- Every published row can be explained from source rules and versioned evidence without reading current mutable records.

Use an exhaustive feasible-allocation oracle on very small synthetic populations to check constraints and the approved priority objective. Compare that independent result to the production engine. Simulation samples, successful database writes and a plausible closing rank are not sufficient proof of correctness.
