# Policy decisions, edge cases and launch gates

This register prevents ambiguous text from becoming accidental policy. `U` items require a written university decision or a verified applicable order before the affected feature is enabled. Development may proceed with disabled configuration and synthetic tests; a configurable guess is still a guess.

## 1. Policy decision register

| ID | Decision required / evidence | Proposed safe implementation until resolved | Owner |
|---|---|---|---|
| U01 | Which academic year will launch, and what amendments/schedules supersede the supplied 2025–26 text? p.3 §1.5 | Versioned 2025 baseline only; no claim of current-cycle validity | Admissions authority |
| U02 | Integer rounding/roster for every percentage quota; rounding of management half and additional pools | Require approved integer capacity matrix; do not round buckets independently | Seat/affiliation authority |
| U03 | EWS denominator in self-financing arrangements: merit-half table versus total-strength note, pp.7–8 | Block EWS matrix approval for affected types | Admissions authority |
| U04 | Wayanad SC/ST reversal scope across aided/self-financing offering types, pp.6–7 | Explicit scope per policy release | Reservation authority |
| U05 | Scope of “one benefit at a time,” p.6; stacking activity, NCC enhancement, service and locality | Purpose-based exclusion/stacking matrix, no universal default | Academic/admissions authority |
| U06 | NCC B/C coexistence; whether highest only; issuer wording, pp.15–16 | Store both evidence records, require rule decision | Academic authority |
| U07 | Wayanad ST +20 versus district +10; locality for unaided courses in aided colleges, p.25 | Block ambiguous locality combination | Academic authority |
| U08 | Which bonus types may establish eligibility and on what raw/normalized scale? p.16 | Separate eligibility bonus policy from ranking bonus | Academic authority |
| U09 | Computational Mathematics explicit SC60/ST55 versus general pass-minimum relaxation, pp.18,24; SEBC five percentage points and eligibility for open merit | Programme-specific precedence and open-seat eligibility decision | Academic authority |
| U10 | Alternatives in CS/Electronics, Cyber Security and Geoinformatics weights; one/best/sum/priority? pp.18–20 | No automatic maximum or sum | Academic authority |
| U11 | Missing optional weighted subjects, especially BCA without Maths, Geography/Psychology and Electronics without Maths | Distinguish absent from missing; approved zero/substitute behavior | Academic authority |
| U12 | Afsal-Ul-Ulama index formula absent, p.22; Interior Designing and Furnishing rules absent, p.39 | Disable those offerings for calculated selection until rules supplied | Academic authority |
| U13 | BEJA “B.A. Social Science” mapping, p.35; programme naming equivalences and integrated programme handling | Explicit master mapping, not fuzzy inference | Academic/affiliation authority |
| U14 | Cross-board aggregate subjects, grades, old schemes, Biology equivalence and percentage-weight normalization | Approved board/scheme matrices and worked examples | Academic authority |
| U15 | Multiple separate elective applications: common identity, preferences, simultaneous consideration and one-admission constraint, p.16 | Preserve separate applications; block live matching until identity policy approved | Admissions authority |
| U16 | Tie subject for composite/no-single-subject programmes; complete ties after DOB; scale for tie marks, pp.25–26 | Unresolved decisive ties block publication | Academic/admissions authority |
| U17 | Overlapping reserved/special claims; pool precedence; PWBD5% versus additional up-to-three seats, pp.6,10 | Explicit choice-function policy, tested with overlap cases | Reservation authority |
| U18 | Children's-home seat per college versus per programme, p.11; precise J&K seat scope, p.14 | Require sanctioned scope/count | Admissions authority |
| U19 | Kashmir5%/J&K2 overlap, domicile and cutoff interpretation; sanction/evidence for special nominees, pp.14–15 | Separate entitlements; no double capacity without order | Admissions authority |
| U20 | Whether disability/science exclusion and source sports gender restrictions remain applicable | Verify applicable current authoritative directions before enabling restrictions | University policy authority |
| U21 | Self-financing residual SC/ST conversion; when SEBC cross-category/open conversion occurs; fallback for EWS/community/management/special vacancies | Unspecified conversions disabled; preserve origin quota | Reservation authority |
| U22 | CAP round count, option limits, freeze/float/upgrade consent, lower-option cancellation, trial status, supplementary/spot re-entry | No imported assumptions from other university portals | Admissions authority |
| U23 | General correction rights/windows; clerical exception versus forbidden new mandatory claim; appeal authority and deadlines | Requests accepted only as requests; patch application gated by authority | Admissions authority |
| U24 | Pay/report/confirm sequence and deadline semantics; outage and pending-payment treatment | Explicit per-round state machine and time-bound rules | Admissions + finance |
| U25 | SC/ST/OEC exemption passages pp.8–9 versus university-fee table p.26; PWBD/OEC payable amounts; fee change/double debit/refund exceptions | Separate obligation types; do not infer exemption or charge | Finance authority |
| U26 | Certificate-validity reference date; EWS criteria/expiry; “State/Central Equivalent” recognition exemption scope, p.27 | Verification schema with source-backed requirements | Admissions authority |
| U27 | Complete commerce-subject and VHSE-specialization mapping; additional-language versus optional overlap | Explicit mapping tables, no string substring rules | Academic authority |
| U28 | Sports senior/intercollegiate priority ordering; “others” fallback scope; two-year boundaries and final ties, pp.11–14 | Separate approved sports selector and fixtures | Physical Education authority |
| U29 | Fine-arts aptitude scale, rubric, minimum, bonus applicability and ties; Bharathanatyam row says music test, p.24 | College test entry disabled until approved rubric | Academic/college authority |
| U30 | Missing S.E.S. unaided capacities, p.35; affiliations/conditional CPA and capacity amendments | Offering not selectable until authorized capacity supplied | Affiliation authority |
| U31 | Nativity/locality definitions and evidence; women's-college restrictions and transgender treatment | Use explicit approved conditions, not college-name guesses | Admissions authority |
| U32 | Marthoma CAP exemption and online-registration requirement interaction, pp.3–4,39,43 | Dedicated direct route with approved intake rules | Admissions authority |
| U33 | Multiple sittings/attempt counting, betterment subject combinations, withheld results and actual pass date | Qualification-attempt records and adjudicated normalization | Academic authority |
| U34 | Post-publication corrections that displace others; admission cancellation and appeal sequence | Preserve published history; explicit adjudication and new publication | Admissions authority |
| U35 | Definition of provisional claim acceptance before original verification; rejected-claim fallback and deadline consequences | Claim statuses separate from academic eligibility; no automatic open-seat transfer | Admissions authority |

Each decision record must contain: question, affected rules/offerings, alternatives, concrete example where outcomes differ, source order, approved interpretation, effective cycle/round, approver and test fixture IDs. Where an order changes a result already published, include affected-candidate and seat-impact reports.

## 2. Acceptance-test catalogue

These are tests to implement during delivery, not tests already executed against the application. Expected results that depend on U decisions remain blocked until the policy fixture is approved. Every programme row in the rule catalogue needs at least one eligible, one ineligible where applicable, and one boundary/weightage case in addition to these cross-cutting cases.

### A. Academic data and normalization

| ID | Scenario | Expected result |
|---|---|---|
| A01 | HSE 800/1200, Maths150/200 | Maths base 950 |
| A02 | HSE 800/1200, English120/200 | English base1040 |
| A03 | CBSE400/500, Maths80/100 | Normalized total960, subject160, base1120 |
| A04 | Same total, English70/100 | English base1240 |
| A05 | Subject maximum50 rather than100 | Normalize by recorded maximum; never multiply raw marks blindly |
| A06 | Maximum zero, negative mark, obtained greater than maximum | Reject input, no Infinity/NaN result |
| A07 | Mark zero versus not studied versus missing mark | Distinct states; no truthiness fallback |
| A08 | Grade-only board | Approved conversion required and original grade retained |
| A09 | Unknown board/scheme/subject alias | Block for mapping review; no generic total fallback |
| A10 | VHSE2021+ with practical components | Use prescribed component total; no double-counted practicals |
| A11 | HSE before2010 / VHSE before2021 | Require correct historical scheme |
| A12 | CISCE more than3 electives | Preserve paid elective variants; desired subject included as required |
| A13 | Duplicate same subject under two aliases | Prevent double contribution and duplicate commerce count |
| A14 | Botany/Zoology separate versus Biology combined | Approved equivalence only; no double Biology credit |
| A15 | Aggregate44.999% with threshold45% | Not rounded to45; only approved relaxation/bonus may change result |
| A16 | Marks corrected after snapshot | Old snapshot reproducible; new revision evaluated separately |
| A17 | Qualification failed but index high | Not admitted on score alone |
| A18 | Result withheld/pending at registration | Follow pass-at-registration rule and explicit exception policy |

### B. Programme-specific eligibility and scores

| ID | Scenario | Expected result |
|---|---|---|
| B01 | Maths in non-science stream applying Mathematics | Fails explicit science requirement |
| B02 | Maths major in non-science stream applying standalone AI&ML | Do not add science restriction absent from that row; recognition still required |
| B03 | BCA applicant with Informatics Practice but no Maths | Subject prerequisite satisfied; index absence rule follows U11 |
| B04 | Food Technology with Physics+Chemistry+Maths, no Biology | Meets subject condition |
| B05 | Food Technology Biology present but Chemistry absent | Ineligible |
| B06 | Home Science Biology present, Chemistry absent | Ineligible |
| B07 | Biochemistry with both required subjects | Both marks added to index |
| B08 | Computational Maths SC59.99/60; ST54.99/55 | Evaluate approved U09 precedence at exact boundaries |
| B09 | B.Com Commerce pass under45% | Eligible under programme row subject to recognized pass |
| B10 | B.Com non-Commerce under45% | Apply only approved relaxation/eligibility bonus |
| B11 | BBA Aviation & Airport Commerce applicant44% | Commerce pass exception must not be inherited |
| B12 | BBA Aviation and Hospitality applicant with multiple tourism qualifications | 75 maximum for specified weightage |
| B13 | Four commerce subjects | Commerce weight capped75 |
| B14 | Economics versus Social Science–Economics | 25% subject weight versus fixed50 correctly distinguished |
| B15 | Psychology+Biology in Neurosciences | Psychology15% only; never sum or maximize Biology alternative |
| B16 | Geology applicant qualified through Physics without Geology | Eligibility independent of Geology weight; absence handled per approved rule |
| B17 | Multiple matching Cyber Security weighting subjects | U10 selector applied exactly |
| B18 | Language as additional and optional | Apply approved role-aware rule, not duplicate alias count |
| B19 | Functional English multiple matching subjects | Single20 weight, not20 each |
| B20 | BMMC Journalism optional |10, not Functional English's20 |
| B21 | Fine-arts applicant with missing aptitude result | No ordinary CAP allocation; incomplete college selection |
| B22 | Afsal-Ul-Ulama missing formula / Interior Design missing rule | `BLOCKED_POLICY`, never default total |
| B23 | VHSE applicant to language programme | Not excluded merely for VHSE |
| B24 | Calicut Preliminary regular versus another unrecognized variant | Approved equivalence and precise qualification condition enforced |

### C. Bonuses, deductions and ties

| ID | Scenario | Expected result |
|---|---|---|
| C01 | NSS+SPC both claimed | Base activity benefit15 maximum |
| C02 | NCC attendance74.99% versus75% | Certificate/attendance boundary enforced |
| C03 | NCC B and C both uploaded | U06 approved enhancement; no accidental15 enhancement |
| C04 | Scouts certificate from school level before +2 | No qualifying-period benefit unless specifically authorized |
| C05 | Service claimant from CAPF/Coast Guard | Not eligible for stated Army/Navy/Air Force benefit |
| C06 | Bonus makes percentage threshold reachable | Approved eligibility calculation used; bonus not counted twice in rank |
| C07 | Same student/programme in home and other district | Offering-specific index differs when rule applies |
| C08 | Unaided college same district but different taluk | Taluk rule, not district rule |
| C09 | Wayanad ST and home-district claims | Approved stacking from U07, no invented30 |
| C10 | Attempts1,2,3,4,5 | Deductions0,10,20,25,25 |
| C11 | Betterment only | No extra passing-attempt deduction |
| C12 | Multiple failed parts/sittings | U33 counting definition, not number of subjects failed |
| C13 | Equal index, different subject marks | Subject mark decides |
| C14 | Equal index/subject, different English | English decides |
| C15 | Equal all marks, different DOB | Older candidate first |
| C16 | Equal through DOB at last seat | Approved residual tie policy or blocked publication |
| C17 | Scores differ beyond displayed2 decimals | Exact comparison preserved |
| C18 | Broken rule evaluation | Blocking error; no zero/total fallback |

### D. Reservation and seat matrix

| ID | Scenario | Expected result |
|---|---|---|
| D01 | Government base100, non-Wayanad | Open60, SC15, ST5, SEBC8/7/1/1/3; additional pools separate |
| D02 | Government base100, Wayanad | SC5/ST15 under source scope |
| D03 | Self-financing base100 | Management50; statutory distribution based on remaining50, using approved integer apportionment |
| D04 | Sanctioned strength25,29,33,35 | Approved roster/rounding; base sums exactly to sanctioned strength |
| D05 | EWS added to base100 non-minority | Additional capacity, not reduction of open seats; denominator policy enforced |
| D06 | Minority institution EWS | Not automatically generated |
| D07 | Unaided programme in aided college | Offering-specific funding matrix |
| D08 | Same college/programme additional batch | Separate capacities/options, no merged or duplicated seats |
| D09 | Reservation claimant highest on open merit | Uses open seat under approved open-eligibility policy |
| D10 | SC+PWBD+other special entitlement | One seat only; approved choice precedence |
| D11 | Disability39.99% versus40% | Benchmark boundary and valid certificate required |
| D12 | PWBD5% and special up-to-three capacity | U17 prevents accidental duplication/under-counting |
| D13 | EWS applicant belongs to SEBC but declines SEBC | Not EWS merely by declining claim |
| D14 | BPL ration card without required certificate | Claim not verified solely from card |
| D15 | NCL/SC certificate expiry boundary | U26 reference date and stated validity used |
| D16 | OEC assistance-only community, income≤6lakh | Fee-assistance eligibility does not grant OEC residual seats |
| D17 | Assistance income600000 versus600000.01 | Maximum-income boundary applied exactly |
| D18 | Regional community inclusion/exclusion | Geographic entitlement verified, not fuzzy name match |
| D19 | Non-Keralite mandatory-reservation request | Reject unless explicit route exception |
| D20 | Kannada/Urdu special route at wrong college | No entitlement there |
| D21 | ULM +2 Urdu versus SSLC Urdu | Tier priority before lower-tier fallback |
| D22 | Conditional affiliation / missing seat count | Offering disabled, not selectable |
| D23 | Children's home multiple programmes | Approved college/programme scope, no duplicate invented seats |

### E. Allotment, conversion and direct routes

| ID | Scenario | Expected result |
|---|---|---|
| E01 | Two-offering displacement example in algorithm | B→X, A→Y, C unallotted |
| E02 | Input candidates shuffled | Same result under fixed approved strict policy |
| E03 | Candidate has no valid options | Explicit unallotted reason; no crash |
| E04 | More seats than eligible applicants | Vacancies remain; no ineligible filler |
| E05 | More applicants than seats | Correct boundary ranks and waiting/unallotted reasons |
| E06 | Reserved/open example in algorithm | SC A open, SC C reserved, no double seat |
| E07 | Candidate upgrades; previous seat released | Approved cascade fills vacancy; no double ownership |
| E08 | Frozen/protected incumbent outranked by newcomer | Protection follows approved round policy without corrupting unrelated pool capacity |
| E09 | Tentative upgrade later displaced | Protected fallback not lost |
| E10 | SC vacant but ST candidates available | Authorized interchange before later fallback |
| E11 | SC/ST vacancies before required special notification/allotment | No premature OEC/open conversion |
| E12 | Backward-minority aided residual seat | Community-before-OEC chain correctly applied |
| E13 | Government SEBC subcategory empty, other SEBC available | Approved cross-SEBC merit stage before open |
| E14 | Conversion changes available pools | Reconsider eligible applicants; no stale rejection pointers |
| E15 | Sports/KLM/ULM exclusive pool no candidates | Remains vacant |
| E16 | Lakshadweep/Andaman/strife-hit vacancy | Not allocated to general candidate |
| E17 | Management-only registration | Excluded from CAP but college route possible |
| E18 | Existing CAP registration applies management | No mandatory second registration |
| E19 | Current-year SAY pass during regular round | Supplementary only under source rule |
| E20 | No-show regular offer deadline | Admission lost and further regular participation excluded |
| E21 | Multiple elective applications same person | Approved coupled identity/preference policy, not arbitrary dedupe |
| E22 | Manual admission and CAP publication race | One authoritative seat/person outcome, losing transaction revalidates |
| E23 | Worker dies/retries halfway | No published partial result; identical recovered output |
| E24 | Rule/correction changes after snapshot | Run marked stale or remains historical only; cannot publish silently |
| E25 | Concurrent publishers or expired execution lease | Fencing/version check allows one authoritative commit |
| E26 | No blocking pairs claimed for policy | Independently checked against actual choice function and assumptions |
| E27 | Non-substitutable overlap fixture | Must not claim ordinary DA guarantee; require approved mechanism |

### F. Sports and special selection

| ID | Scenario | Expected result |
|---|---|---|
| F01 | Ordinary sports achievement22 vs below22 |22 minimum, subject to other criteria |
| F02 | Extra sports-seat sanction achievement below32 | Does not meet separate extra-sanction minimum |
| F03 | Several sports achievements | Best score primary, not sum |
| F04 | Older than previous two academic years | Excluded under approved year boundaries |
| F05 | Sports tie by place/count/next result/year/individual/record/qualifying marks | Each comparator applied in source order, with approved external priorities |
| F06 | “Others” sport with listed-sport candidates available | Restricted fallback enforced |
| F07 | Sports provisional list visible for less than3 days | Finalization blocked |
| F08 | Sports admitted candidate withdraws | Next eligible sports candidate; otherwise vacant |
| F09 | Kashmiri migrant versus specified non-migrant | Correct domicile requirement and approved capacity overlap |
| F10 | Armed-forces nominee without sanction/evidence | No invented unlimited seat |
| F11 | Fine arts qualifying and aptitude maxima differ | Normalize both to approved common scale before50:50 |

### G. Applications, corrections and permissions

| ID | Scenario | Expected result |
|---|---|---|
| G01 | Shared family phone, different legitimate candidates | Not falsely merged solely by phone |
| G02 | Applicant reads another ID/document | Forbidden without information leakage |
| G03 | Duplicate submit due to double click/network retry | One submission/application revision |
| G04 | Submit with omitted options / required fields | Rejected before CAP submission |
| G05 | Form opened before cutoff, submitted after | Approved exact cutoff rule enforced server-side |
| G06 | Mandatory reservation first claimed after submission | Block applicant change under p.8 |
| G07 | Evidence replacement for existing claim | Preserve original claim and evidence history; assess substantive change |
| G08 | Correction proposes district as “contact” change | Merit-impact classification and approval required |
| G09 | Two corrections modify same revision/field | Revision conflict, no silent last-write-wins |
| G10 | Reviewer approves own merit patch | Denied under proposed separation of duties |
| G11 | Approval succeeds but apply transaction fails | Remains approved/unapplied; safe idempotent retry |
| G12 | Correction after published allotment | Adjudication/new version; published rows preserved |
| G13 | Rejected request gets message | Reopens only according to explicit transition rule |
| G14 | Section staff reads outside assigned college/cycle | Denied including exports and background jobs |
| G15 | Staff permission revoked during session | Subsequent protected action denied; cache invalidated |
| G16 | College clerk confirms admission without authority | Denied; Principal/delegated authority required |
| G17 | Staff attempts direct index or settlement edit | No exposed bypass endpoint |
| G18 | Applicant changes option set during run freeze | Rejected or creates later authorized revision; current snapshot unchanged |
| G19 | Fraud found after admission | Authorized revocation workflow and audit; no silent deletion |
| G20 | Technical admin changes academic settings | Requires explicit academic authority, not inferred infrastructure privilege |

### H. Payments, documents and operational failures

| ID | Scenario | Expected result |
|---|---|---|
| H01 | General versus SC/ST/PWBD registration |600 versus300 according to verified/applicable fee claim policy |
| H02 | General versus SC/ST university fee |990 versus920 only after U25 resolution for live charging |
| H03 | Forged browser success redirect | No settlement without provider verification |
| H04 | Same webhook twice, or out of order | One credited settlement, monotonic authoritative state |
| H05 | Wrong amount/currency/application | Reconciliation exception, not paid |
| H06 | Debit succeeded but callback missing | Poll/reconcile; no demand for blind duplicate payment |
| H07 | Callback after deadline | Approved U24 policy; audit actual provider event time |
| H08 | Two successful payment attempts | One obligation settlement plus duplicate-payment case |
| H09 | University payment succeeds but email fails | Payment retained; outbox retries notification |
| H10 | Malicious file, oversized upload, MIME spoof | Quarantine/reject; never publicly serve unscanned file |
| H11 | Signed document link expired or wrong user | Deny; reissue only after authorization |
| H12 | Claim certificate rejected at college | Re-evaluate through authority; no automatic reserved-to-open transfer |
| H13 | Principal checklist incomplete | Admission confirmation blocked |
| H14 | Anti-ragging or anti-dowry undertaking missing | Final admission checklist incomplete under source requirement |
| H15 | Withdrawal and admission confirmation race | One consistent final state and seat ledger |
| H16 | Notification service outage on publication | Published version available; durable retry; no allocation rollback |
| H17 | Database restore and queue replay | No duplicate payment/admission/publication effects |
| H18 | Deadline traffic and queue backlog | Agreed load target met; no lost drafts/submissions |
| H19 | Audit/export includes sensitive claims | Role-scoped, masked as appropriate and access logged |
| H20 | Close-cycle totals differ from gateway/seat ledger | Closure blocked pending reconciliation |

## 3. Test strategy

1. **Rule fixtures:** one reviewed fixture set per programme and board scheme, with exact arithmetic and source references.
2. **Property tests:** no duplicate person assignment, no over-capacity, no unauthorized pool membership, deterministic replay, source-order independence where guaranteed, no rounding-driven tie changes.
3. **Independent small oracle:** enumerate feasible assignments for tiny policy cases and compare priorities/outcomes; do not simply duplicate production code in tests.
4. **Database integration tests:** transactions, concurrent submissions, live-seat uniqueness, idempotency, stale snapshots, approvals and outbox recovery.
5. **API authorization tests:** every role/resource/action and cross-college/cross-applicant attempt, including downloads/jobs/exports.
6. **Provider simulation:** payment pending/failure/timeout/duplicate/late delivery; run against documented mock/sandbox contracts before live use.
7. **Full rehearsal:** synthetic population spanning all quotas and college types, all rounds and non-CAP routes, correction and admission closure.
8. **Operational rehearsal:** publication crash, provider outage, staff-permission revocation, backup restore and deadline load.

## 4. Production release gate

Release only when every active offering has approved affiliation/capacity/rules; all affecting U decisions are resolved; the full golden suite passes; an independently reviewed allocation rehearsal reconciles; payment and seat ledgers balance; staff training and incident owners exist; and the university has approved the concrete policy release and publication workflow.

Keep this register alive. Every real complaint, unexpected board transcript, court/university order or operational incident becomes a new traceable decision and regression fixture.
