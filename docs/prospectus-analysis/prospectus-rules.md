# Prospectus rule catalogue

Source: supplied Kannur University FYUGP prospectus 2025–26. See [scope and evidence conventions](README.md). P = prospectus; D = design; U = unresolved. This catalogue is for policy implementation and review; it is not an automatically approved production rule seed.

## 1. Rules that apply before programme evaluation

| ID | Rule and implementation consequence | Source |
|---|---|---|
| G01 | Admissions require valid affiliation. Never activate an offering in anticipation of affiliation. | p.3 §1.4 |
| G02 | Online registration is compulsory across the listed routes; community, management and sports applicants also submit the application printout to the college. Model college selection separately from CAP selection. | pp.3,7–8,13 |
| G03 | No upper age limit for FYUGP. DOB remains necessary for identity and tie-breaking. Do not invent a minimum age from this text. | p.4 §2.3 |
| G04 | Basic eligibility is a pass in Kerala HSE/VHSE or a university-recognized equivalent. Recognition and programme subject requirements are distinct checks. | p.16 §6 |
| G05 | Kannur Afsal-Ul-Ulama Preliminary is equivalent to Kerala +2 Humanities; English explicitly also permits Calicut Afsal-Ul-Ulama Preliminary (Regular). Preserve awarding institution and regularity. | pp.16,22 |
| G06 | Current-year SAY pass candidates register before supplementary allotment and are considered in supplementary allotment. A SAY pass is not automatically regular-round eligible. | p.4 |
| G07 | CAP needs personal data, academic data and options within the schedule; late/defective applications are excluded. The management-only later registration exception must be separate. | pp.8,27 |
| G08 | Applicants must satisfy eligibility at registration; original documents are verified at admission and eligibility confirmed before admission closure. Distinguish declared/provisional evidence from verified evidence. | pp.8,27 |
| G09 | Mandatory reservation claims must be made in the original online submission; omitted claims are not entertained later and applicants cannot alter claims once made. A correction ticket is not permission to bypass this. | p.8 |
| G10 | Mandatory/special reservation is for Keralites unless expressly excepted. Preserve nativity evidence; nominated external-state routes have explicit exceptions. | p.8 |
| G11 | False information can cancel admission. Non-reporting on the prescribed admission date loses admission and excludes further regular allotments under any stream. Supplementary re-entry needs a separate policy. | pp.27–28 |
| G12 | Grades must be entered as corresponding marks. No rounding of marks/percentages to the nearest whole number. Approved board conversion tables are required. | p.28 |
| G13 | Boards with more than three electives, including CISCE, may require separate applications with different three-elective combinations and separate fees. The desired subject must be included with two other electives from that stream. | p.16 §5.1.2 |
| G14 | The prospectus says one benefit at a time for a particular purpose, but also explicitly allows some added weights. Do not make all benefits globally exclusive or globally additive. | pp.6,16,25 |

## 2. Calculation notation and shared rules

- `T` = qualifying total on the approved 1200 basis.
- `S(subject)` = subject mark expressed on the approved 200 basis; its subject role and board mapping matter.
- `A(language)` = additional-language mark on that basis, not an arbitrary elective with a similar name.
- `has(subject/role)` = that subject was studied in the applicable qualification/application combination, supported by the transcript.
- `B` = applicable extracurricular/service bonuses; `L` = locality weight; `D = min(10 × (passingAttempts − 1), 25)`.
- Proposed evaluation composition: `index(option) = programmeBase + approved B + approved L − D`. Store every term. Exact stacking and bonus-assisted eligibility are unresolved where noted.
- `PASS` in the table always means recognized qualifying examination passed, with any extra prerequisites in the same row.
- Subject alternatives separated by `/` reproduce the source's alternatives. **They do not authorize summing all matching subjects or choosing the highest.** Configure that selection only after clarification.
- A subject not studied, a missing mark, an unmapped subject and a genuine mark of zero are four different states. Required missing data blocks evaluation. Zero for an absent optional weighting subject is a proposed interpretation requiring an approved rule.
- General relaxation note on p.24: SC/ST/PWBD pass minimum; SEBC 5% relaxation from the prescribed minimum. Interpret 5% as five percentage points only after confirmation. Subject prerequisites remain; a relaxation does not create a subject never studied. Computational Mathematics has explicit SC/ST thresholds that conflict with a blanket pass-minimum reading; keep it blocked until precedence is settled.

## 3. Complete programme-table transcription into rules

The following 61 rows cover the entries in §7. The source repeats a serial number in the language table, so use stable internal IDs rather than printed serial numbers. B.Com specializations and other grouped entries need separate offering records even where the rule is shared.

### Science — 24 entries

| ID | Programme | Additional eligibility beyond PASS | Programme base index | Page / caveat |
|---|---|---|---|---|
| S01 | Mathematics | Mathematics, science stream | `T + S(Mathematics)` | 17 |
| S02 | Physics | Physics | `T + S(Physics)` | 17; no explicit science-stream restriction in this row |
| S03 | Chemistry | Chemistry | `T + S(Chemistry)` | 17 |
| S04 | Zoology | Biology | `T + S(Biology)` | 17 |
| S05 | Botany | Biology | `T + S(Biology)` | 17 |
| S06 | Geology | Any of Physics, Chemistry, Mathematics, Geology, Statistics | `T + 0.15 × S(Geology)` if studied | 17; 15% of subject marks, not 15 flat points |
| S07 | Geography | None | `T + S(Geography)` | 17; absence handling needs approval |
| S08 | Home Science | Biology **and** Chemistry | `T + 0.20 × S(Home Science)` | 17; absence handling needs approval |
| S09 | Statistics | Mathematics, science stream | `T + S(Mathematics)` | 17 |
| S10 | Polymer Chemistry | Chemistry | `T + S(Chemistry)` | 17–18 |
| S11 | Biochemistry | Chemistry **and** Biology | `T + S(Chemistry) + S(Biology)` | 18 |
| S12 | Psychology | None | `T + S(Psychology)` | 18; do not require Psychology merely because it has weightage |
| S13 | Microbiology | Biology | `T + S(Biology)` | 18 |
| S14 | Plant Science | Biology | `T + S(Biology)` | 18 |
| S15 | Forestry | Biology | `T + S(Biology)` | 18 |
| S16 | Bio Informatics | Biology, science stream | `T + S(Biology)` | 18 |
| S17 | Biotechnology | Biology | `T + S(Biology)` | 18 |
| S18 | Electronics | Science stream | `T + S(Mathematics) + 0.20 × S(Computer Science/Electronics)` | 18; Maths is in formula but not explicit prerequisite; alternatives unresolved |
| S19 | Computational Mathematics | Mathematics as major subject, science; aggregate 70%; SC 60%, ST 55% | `T + S(Mathematics)` | 18; explicit/general relaxation conflict |
| S20 | Life Science (Zoology) & Computational Biology | Biology | `T + S(Biology)` | 18 |
| S21 | Hotel Management and Catering Science | Aggregate 50% | `T` | 18–19 |
| S22 | Food Technology | Physics **and** Chemistry **and** (Biology **or** Mathematics) | `T + S(Physics) + S(Chemistry)` | 19 |
| S23 | Psychology and Neurosciences | Aggregate 50% | `T + 0.15 × S(Psychology)` if Psychology studied; otherwise `T + 0.10 × S(Biology)` if Biology studied | 19; if both, use Psychology only, even if Biology gives a larger term |
| S24 | Geoinformatics and Remote Sensing | None | `T + 0.20 × S(Geography/Geology/Mathematics/Statistics/Computer Science/Computer Applications)` | 19; multiple-subject selection unresolved |

### Technology — 7 entries

| ID | Programme | Additional eligibility beyond PASS | Programme base index | Page / caveat |
|---|---|---|---|---|
| T01 | Computer Science | Mathematics, science stream | `T + S(Mathematics) + 0.20 × S(Computer Science/Electronics)` | 19 |
| T02 | Integrated M.Sc. Computer Science (AI & ML) | Mathematics as major subject, science stream | Same as T01 | 19; retain integrated-programme identity/duration |
| T03 | Computer Application / BCA | Any Computer Science, Mathematics, Computer Application, Informatics Practice | Same as T01 | 19; eligible without Maths; absent Maths handling needs confirmation |
| T04 | Costume and Fashion Designing | None | `T + 50` for VHSE in concerned specialization; otherwise `T` | 19–20; approved specialization mapping needed |
| T05 | Computer Science with Artificial Intelligence and Machine Learning | Mathematics, science stream | Same as T01 | 20 |
| T06 | Artificial Intelligence and Machine Learning | Mathematics as major subject | Same as T01 | 20; source does not specify science stream here |
| T07 | Cyber Security | Mathematics as major subject, science stream | `T + S(Mathematics) + 0.20 × S(Computer Science/Electronics/Informatics Practice/Computer Application/Information Technology)` | 20 |

### Humanities — 7 entries

| ID | Programme | Additional eligibility beyond PASS | Programme base index | Page |
|---|---|---|---|---|
| H01 | Economics | None | `T + 0.25 × S(Economics)` | 20 |
| H02 | Development Economics | None | `T + 0.25 × S(Economics)` | 20 |
| H03 | Arabic and Islamic History | None | `T + 50` if Arabic or Islamic History studied | 20; single 50-mark award |
| H04 | Urdu and Islamic History | None | `T + 50` if Urdu or Islamic History studied | 20 |
| H05 | History | None | `T + 50` if History studied | 20 |
| H06 | Philosophy | None | `T + 50` if Logic or Psychology studied | 20 |
| H07 | Social Work / BSW | Minimum 45% | `T` | 20–21 |

### Social Sciences — 3 entries

| ID | Programme | Additional eligibility beyond PASS | Programme base index | Page |
|---|---|---|---|---|
| SS01 | Political Science | None | `T + 50` if Political Science or Civics studied | 21 |
| SS02 | Social Science–History | None | `T + 50` if History studied | 21 |
| SS03 | Social Science–Economics | None | `T + 50` if Economics studied | 21; different from Economics' 25% formula |

### Languages and Literature — 9 entries

VHSE candidates are expressly eligible for this faculty (p.21). Optional-language weightage and additional-language marks have separate roles.

| ID | Programme | Eligibility | Programme base index | Page |
|---|---|---|---|---|
| L01 | Malayalam | PASS | `T + 2 × A(Malayalam) + 20` if Malayalam optional studied; omit 20 otherwise | 21 |
| L02 | Hindi | PASS | Same pattern for Hindi | 21 |
| L03 | Sanskrit | PASS | Same pattern for Sanskrit | 21 |
| L04 | Kannada | PASS | Same pattern for Kannada | 21–22 |
| L05 | Arabic | PASS, or specified Afsal-Ul-Ulama Preliminary qualification | Same pattern for Arabic | 22 |
| L06 | Afsal-Ul-Ulama | PASS, or specified Afsal-Ul-Ulama Preliminary qualification | **Not specified: blank cell in original PDF** | 22; production blocker |
| L07 | Functional Hindi | PASS | Same pattern as Hindi | 22 |
| L08 | English | PASS; Calicut Afsal-Ul-Ulama Preliminary (Regular) expressly allowed | `T + 2 × S(English) + 20` if English optional studied | 22 |
| L09 | Functional English | PASS | `T + 2 × S(English) + 20` if Communicative English, Functional English, Journalism, Media Studies or English Literature studied at +2 | 22; single 20-mark weight, not per subject |

### Commerce and Management Studies — 8 entries

| ID | Programme | Additional eligibility beyond PASS | Programme base index | Page |
|---|---|---|---|---|
| C01 | B.Com Finance / Co-operation / Marketing / Computer Application / Logistics | Non-Commerce group: aggregate at least 45%; Commerce: pass | `T + min(25 × qualifyingCommerceSubjectCount,75)` | 23 |
| C02 | BTTM | 50% | `T + 75` if Tourism at higher-secondary level, including VHSE/CBSE | 23 |
| C03 | BBA | Non-Commerce: 45%; Commerce: pass | `T` | 23 |
| C04 | BBA TTM / BBA Retail Management | Non-Commerce: 45%; Commerce: pass | `T + min(25 × commerceSubjectCount,75)` | 23 |
| C05 | BBA Aviation and Hospitality | None | `T + 75` for specified VHSE/CBSE Travel and Tourism / Catering and Hospitality Management qualification; maximum 75 | 23 |
| C06 | BBA Aviation & Airport Management | 45% for all streams | `T` | 23; do not inherit commerce-pass exception |
| C07 | BBA Hospital Administration | Non-Commerce: 45%; Commerce: pass | `T` | 23–24 |
| C08 | BBA Logistics | Non-Commerce: 45%; Commerce: pass | `T` | 24 |

C01 lists Accounting, Business Studies, Management Studies, Auditing, Computer Application, Banking, Income Tax and Economics as commerce subjects. The wording “such as” requires an approved complete mapping. Count each distinct accepted subject once; do not automatically restrict subject weightage to Commerce-stream applicants unless ordered. C04's complete qualifying subject list also requires confirmation.

### Communication and Fine Arts — 3 entries

| ID | Programme | Eligibility | Index / route | Page |
|---|---|---|---|---|
| M01 | Bachelor of Multimedia & Communication | PASS | `T + 10` if Journalism optional studied | 24 |
| F01 | BA Carnatic Music | PASS | 50:50 qualifying examination and college aptitude test; outside CAP, online registration and college printout required | 24 |
| F02 | BA Bharathanatyam | PASS | Same 50:50 structure; outside CAP | 24; row says music aptitude test: clarify actual test rubric |

For F01/F02, a proposed common-scale calculation is `0.5 × qualifyingPercentage + 0.5 × aptitudePercentage`. The normalization, bonus/deduction applicability, test maximum, minimum test score and ties require approval before activation.

**Annexure mismatch:** B.Sc Interior Designing and Furnishing appears at the IIHT college, p.39, with 25 seats, but §7 supplies no eligibility/index rule. B.A. Social Science at BEJA, p.35, requires mapping to the correct rule; do not assume History or Economics. S.E.S. unaided BCA and B.Com Computer Application rows on p.35 have no seat counts. Keep incomplete offerings disabled.

## 4. Normalization, bonus, deduction and tie rules

### Board normalization (pp.24–25 §7.1)

1. Kerala HSE from 2010: use qualifying total and concerned subject marks on the stated 1200/200 basis.
2. VHSE from 2021: total = English + Entrepreneurship Development + Vocational Theory (out of 200) + three optionals. Do not add every practical/theory field blindly. Obtain approved conversion where source marks are differently structured.
3. Other boards, including CBSE/CISCE: `T = rawTotal / rawTotalMaximum × 1200`; concerned subject contribution uses twice the percentage, equivalently `S = subjectRaw / subjectMaximum × 200`.
4. English's doubled subject contribution becomes four times percentage: `T + 2 × S(English)`.
5. Extending the same 200-scale subject normalization to every percentage-weighted formula is a sensible proposed implementation, but the detailed cross-board matrix needs university approval.
6. Older HSE/VHSE schemes, grades, additional subjects, exemptions, combined Biology, compartmental examinations, marks from different sittings and recognized alternative qualifications need explicit scheme versions. Never infer best-five/best-three totals silently.

### Bonus and locality rules

| Rule | Value / condition | Source |
|---|---|---|
| NSS/NCC/SPC/Scouts/Guides/Ranger/Rower | One base benefit of 15, not 15 each; qualifying-level participation. Scouts etc. need Rajyamudra/Nanmamudra certificate. | pp.15–16,25 |
| NCC | Attendance at least 75%; directorate/director certificate conditions. B certificate adds 5; C adds 10. Whether B and C can ever stack is not explicitly resolved; propose highest valid certificate only pending approval. | p.16 |
| NSS / SPC | Competent-authority certificates; p.15 also refers to Director-issued NSS/NCC certificates. Preserve issuer and verify acceptable authority. | pp.15–16 |
| Ex-servicemen / eligible dependants | 15 for ex-servicemen and widows/children of Jawans and ex-servicemen, Army/Navy/Air Force only; excludes paramilitary/CAPF/GREF/Coast Guard. | p.16 |
| Government/aided locality | 10 where applicant belongs to the college's district | p.25 |
| Unaided locality | 10 at taluk level | p.25 |
| Wayanad ST | 20 for ST applicants of Wayanad entering Arts & Science colleges in Wayanad under Kannur | p.25 |
| Bonus-assisted eligibility | Bonus may establish eligibility, and then appears in the ranking sum; not twice. Scope, normalization and stacking require confirmation. | p.16 §5.1.1(e) |

The district/taluk rule makes index marks **offering-specific**, not simply programme-specific. For an unaided programme in an aided college, confirm whether the institution or offering funding type determines the locality rule. Confirm whether the Wayanad ST 20 replaces or adds to district 10; do not guess.

### Attempts and ties

- Deduct 10 per successive attempt after first, maximum 25. Attempts mean chances taken to pass any part; betterment is not a chance (p.26).
- Ordinary tie chain: index descending → marks of subject opted descending → English descending → older DOB first (pp.25–26). Which subject/aggregate is used for multi-subject or no-single-subject programmes requires a configured rule.
- No final tie rule is supplied after DOB. Do not use application creation time, name, UUID or random choice as substantive priority without an order.
- Preserve rational/exact decimal comparisons. Rounding to two decimals for computation is not justified by the prospectus; p.28 expressly prohibits nearest-whole rounding. Display formatting must not change rank order.

### Worked calculations

| Case | Result before unrelated bonuses |
|---|---|
| HSE total 800/1200, Maths 150/200 | Mathematics index `800 + 150 = 950` |
| Same total, English 120/200 | English index `800 + 240 = 1040` |
| CBSE total 400/500, Maths 80/100 | `960 + 160 = 1120` |
| Same CBSE total, English 70/100 | `960 + 280 = 1240` |
| Economics `T=960`, Economics 160/200 | `960 + 40 = 1000`; Social Science–Economics would be `1010` |
| Psychology/Neurosciences `T=960`, Psychology 100, Biology 190 | `960 + 15 = 975`, not `994` and not `979` |
| B.Com `T=900`, four qualifying commerce subjects | `900 + 75 = 975`, not 1000 |
| Mathematics base 950, one NSS bonus 15, district 10, second passing attempt | `950 + 15 + 10 − 10 = 965`, assuming those benefits may coexist |
| Passing attempts 1,2,3,4,5 | Deductions `0,10,20,25,25`; betterment alone leaves attempt count unchanged |

## 5. Mandatory seat matrices

### Base seats: percentages of sanctioned strength (pp.6–8)

| Institution / offering type | Open | SC | ST | SEBC | Community | Management |
|---|---:|---:|---:|---|---:|---:|
| Government college | 60% | 15% | 5% | ETB 8%, MU 7%, LC 1%, OBX 1%, OBH 3% | — | — |
| Aided forward community | 50% | 15% | 5% | — | 10% | 20% |
| Aided forward minority | 50% | 15% | 5% | — | 10% | 20% |
| Aided backward community | 40% | 15% | 5% | — | 20% | 20% |
| Aided backward minority | 40% | 15% | 5% | — | 20% | 20% |
| Aided educational society | 60% | 15% | 5% | — | — | 20% |

Wayanad: source note reverses SC/ST to SC 5%, ST 15%. The aided table carries the same `**` marker; confirm applicability across offering types. Do not silently reverse self-financing percentages.

Government educational institutions (separate class in this document), self-financing colleges, and self-financing programmes in aided colleges have 50% management and 50% merit-route seats. **Within that 50%**: Open 65%, SC 8%, ST 2%, ETB 9%, MU 8%, LC 2%, OBX 1%, OBH 5%. These sum to 100% of the merit half.

EWS is **additional**, 10% over and above total strength, in non-minority institutions (p.8). Do not force the printed table including EWS to sum to 100. Its placement under the self-financing merit-half heading conflicts with the later “total strength” wording: obtain an approved denominator for each type. Minority status must be a verified attribute, not inferred from a college name.

Percentage quotas require integer seats. The prospectus does not supply a rounding/roster algorithm. Store approved integer matrices; if proposing largest-remainder apportionment or a roster, require approval and tie rules first. Do not independently round every bucket and hope the sum matches.

### Evidence and community distinctions (pp.8–10,44–50)

- SEBC needs listed community and non-creamy-layer certificate; NCL validity one year.
- SC/ST certificate validity three years, from the specified revenue authorities.
- OEC Annexure II(c) eligibility for residual SC/ST seats is different from educational-assistance-only Annexure II(e). Do not assign residual seats from a fee-concession flag.
- SC converts to Christianity are treated under OEC, not SC/ST, in this prospectus. Annexures also place relevant converts in OBX. Model category entitlements by purpose, not a single mutually exclusive caste string.
- OEC residual-seat claims require community and NCL evidence. OEC fee concession under government/community quota is stated irrespective of income; assistance-only communities have maximum annual income ₹6 lakh and income-certificate validity one year.
- EWS excludes SC/ST/other backward classes. Being BPL or declining an SEBC claim does not make such a candidate EWS. Require the specified AAY/PHH certificate or EWS income/assets certificate; ration card alone is not the stated certificate.
- Annexure community names contain aliases, regional inclusions/exclusions and legacy-area qualifications. Preserve them as structured conditions: e.g. Malayan and Mala Vettuvan depend on geography; some Thandan entries have exclusions. Do not decide from fuzzy name matching.

## 6. Supernumerary and separately administered seats

| Route | Capacity / criterion | Handling | Page |
|---|---|---|---|
| PWBD | 5% additional per programme; benchmark at least 40%; permanent district medical board or higher certificate | Merit and suitability, not higher disability percentage; source excludes blind candidates' reservation in science; require current authorized applicability before enabling that exclusion | 10 |
| Autism/intellectual disability/specific learning disability/mental illness | Maximum 3 additional seats per programme in govt/aided, four categories treated as one unit | Clarify overlap with 5% PWBD, sanction and suitability | 10 |
| Transgender | 2 additional seats in all affiliated Arts & Science programmes | State-issued transgender identity card at admission | 10 |
| Government children's home / covered juvenile-justice institutions | 1 additional seat in all govt/aided colleges | Text says colleges, not unequivocally per programme; scope unresolved | 11 |
| Sports | 2 additional per UG programme | Separate college sports list; vacant seats remain vacant; extra sanction beyond these has separate conditions | 11–14 |
| Lakshadweep | 1 additional per programme where necessary | UT-sponsored candidates only; cannot convert to others | 14 |
| Kashmiri migrant / specified non-migrant families | Cutoff relaxation up to 10%, subject to minimum eligibility; intake up to 5% coursewise | Migrants' domicile waived; non-migrants need domicile; sanction/overlap with J&K unresolved | 14 |
| Jammu & Kashmir | 2 additional seats for UG programmes in affiliated colleges | Confirm exact seat scope and overlap with other Kashmir route | 14 |
| Andaman & Nicobar | 1 additional per programme where necessary | Native students; cannot convert to others | 14 |
| Kannada linguistic minority | 5% additional in all programmes at Govt Manjeswaram and Govt Kasaragod | Unfilled remain vacant | 14–15 |
| Urdu linguistic minority | 2% additional at Govt Brennen | +2 Urdu second-language candidates first, SSLC Urdu candidates only in absence; vacant remain vacant | 15 |
| Armed Forces killed/disabled in peace-time action: widows/wards | Additional seats as required, no numeric capacity stated | Army/Navy/Air Force only, supporting evidence and sanction | 15 |
| Strife-hit Manipur/other outside-Kerala states | 10% additional per programme where necessary | Exclusive; cannot convert to general applicants; criteria/sanction needed | 15 |

Never put these seats inside the base sanctioned capacity. Never create an unlimited quota because the text says “as required.” Store the authority-approved integer capacity and sanction document.

### Sports rules in implementable form

The 25 ordered achievement tiers on pp.11–12 have marks:

`100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 48, 46, 44, 42, 40, 38, 36, 34, 32, 30, 28, 26, 24, 22`.

Store each tier with its exact competition, representation and medal condition from the source. Minimum ordinary sports-quota achievement is tier 25 (22 marks), including II/III positions. Additional seats under the separate sanction procedure need at least tier 20 (32 marks), Principal recommendation and Director of Physical Education verification. Do not raise the minimum for the ordinary two seats to 32.

The tier definitions, condensed from pp.11–12, are:

| Tier | Achievement | Marks |
|---|---|---:|
| 1 | Represent India at approved World Championships/Olympics and win medal | 100 |
| 2 | Represent India at approved World Championships/Olympics | 95 |
| 3 | Represent India at Commonwealth/Asian Games/Asian Championships etc. and win medal | 90 |
| 4 | Represent India at those Commonwealth/Asian events | 85 |
| 5 | Represent India at World School/World University Games and win medal | 80 |
| 6 | Represent India at regional championship such as SAF Games and win medal | 75 |
| 7 | Represent India at World School/World University/regional championship such as SAF Games | 70 |
| 8 | Represent Kerala at National Senior/Junior/Youth Championships and win medal | 65 |
| 9 | Represent a university at All India Inter-University competition and win medal | 60 |
| 10 | Represent Kerala/combined CBSE/ICSE/Navodaya/Kendriya Vidyalaya team at All India School Games and win medal | 55 |
| 11 | Represent Kerala at South Zone Senior/Junior/Youth Championships and win medal | 50 |
| 12 | Represent Kerala in senior South Zone/National Championship | 48 |
| 13 | Represent Kerala in junior/youth South Zone/National Championship | 46 |
| 14 | Represent Kerala at All India School Games organized by SGFI | 44 |
| 15 | Represent university in zonal/All India Inter-University Championship | 42 |
| 16 | Represent district at senior Inter-District Championship and win medal | 40 |
| 17 | Represent combined All India Navodaya/Kendriya Vidyalaya/CBSE/ICSE team at National School Games, SGFI participation | 38 |
| 18 | Represent state at All India Rural/Women's Sports and win medal | 36 |
| 19 | Represent district at junior/youth Inter-District Championship and win medal | 34 |
| 20 | Represent zone/revenue district/sports school/sports hostel/school at Kerala State School Championships and win medal | 32 |
| 21 | Represent college at Inter-Collegiate Championship and win medal | 30 |
| 22 | Represent state at All India Rural/Women's Sports | 28 |
| 23 | Win medal at national inter-school/inter-region CBSE/ICSE/ISC/Navodaya/Kendriya Vidyalaya championships | 26 |
| 24 | Represent revenue district at state/zonal Senior/Junior/Youth Championships or State School Games | 24 |
| 25 | Win place in specified revenue-district Senior/Junior/Youth/School competitions or specified regional-cluster/state championships | 22 |

Retain the original tier text alongside these summaries, particularly tier25's competition wording. Approved world competitions require the specified international/national apex-body sponsorship and Sports Authority of India/Government clearance. National championships are conducted by national apex bodies; district competitions mean revenue-district association competitions; regional school competitions have the specified KV/Navodaya/CBSE basis. Age-limited Youth/Junior/Sub-Junior competitions are junior unless the relevant national federation classifies them as senior. These organizer/classification checks belong in sports evidence verification, not just a free-text achievement label.

Use the **best achievement**, not a sum, for the primary score. Only previous two academic years' achievements count for 2025–26; encode exact academic-year boundaries. Only AIU-approved disciplines qualify. Source priorities include university inter-collegiate events and senior-level achievements; their position relative to the main tiers needs clarification.

Tie sequence: placing I/II/III → number of achievements at same level, with better placings first → next best achievement → achievement closer to selection year → individual over team → new record → qualifying-exam marks. A residual tie needs an order.

The 30 listed disciplines are Archery, Athletics, Badminton, Ball Badminton, Basketball, Best Physique (men only in source), Boxing (men only in source), Chess, Cricket, Cross Country, Fencing, Football, Gymnastics, Handball, Hockey, Judo, Kabaddi, Kalaripayattu, Kho-Kho, Power Lifting, Softball, Swimming, Table Tennis, Tae Kwon Do, Tennis, Tug of War, Volleyball, Weight Lifting, Wrestling and Yogasana. Preserve source spellings as aliases. “Others” can be considered only without applicants in listed sports, with valid evidence. Confirm scope of this fallback.

College Principal and Physical Education Department prepare the list; publish provisionally for a **minimum of three days** for redressal, then finalize. On discontinuation, admit the next eligible sports-list candidate; if none, keep the seat vacant. Sports merit is distinct from academic NCC/NSS bonus scoring.

## 7. Fees, evidence and final admission

P: registration fee ₹600; SC/ST/PWBD ₹300 (p.26). Separate approved elective-combination applications each pay registration fees (p.16).

P: university admission fee table gives General ₹990 and SC/ST ₹920 (p.26). General components: affiliation 125, union 125, sports 300, development 70, recognition 185, matriculation 185. SC/ST excludes development 70. Do not infer PWBD/OEC admission-fee amounts from their registration-fee category.

P: SBI e-pay is specified; receipt transaction ID is produced at admission. College fees are collected by colleges. Registration/university fees are described as non-refundable. The text about wrong payment is awkward and earlier SC/ST/OEC exemption statements conflict with these tables; obtain the approved fee and exception policy, rather than charging or refunding by inference. SC/ST departmental refund claims are mentioned separately.

Required admission checklist (pp.27–28,51–55):

1. Completed application printout; registration and university-fee receipts.
2. Original qualifying marks, DOB proof, transfer certificate, course/conduct certificate.
3. Applicable community/caste/EWS/AAY-PHH and NCL certificates.
4. Original weightage/bonus and special-quota evidence; nativity evidence.
5. Recognition certificate where required. Listed exemptions include Kerala HSE/VHSE/THSE, NIOS, Kerala Literacy Mission, CBSE, CISCE and State/Central Equivalent; the last category needs a controlled approved list.
6. Identity/photo verification by college; Principal/Head personally responsible for correctness and eligibility confirmation before admission closure.
7. Anti-ragging undertaking by student with parent/guardian endorsement; anti-dowry student and parent/guardian undertakings. Preserve form versions and signatures. Aadhaar fields in annexure forms do not, by themselves, authorize making Aadhaar mandatory for initial registration.
8. Scholarship forms for eligible categories; matriculation/recognition forms and admission-fee receipt submitted onward as required.

## 8. FYUGP boundary after admission

P: three-year exit degree needs 133 credits; honours 177 credits with optional 8-credit project; honours with research 177 including 12-credit dissertation. Maximum completion duration is eight years, with breaks and faster/slower pathways described on pp.5,28–29. Research pathway depends on eligible departments/faculty, capacity and later selection rules. These are student-record/curriculum requirements, not extra first-year eligibility tests. Export a stable student/admission record into the academic system; do not claim a first-year admission portal implements the entire degree lifecycle.
