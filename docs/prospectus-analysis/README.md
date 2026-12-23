# Kannur University FYUGP admission portal — implementation blueprint

Prepared from the supplied **2025–26 prospectus**, notification DOA/A2/2526/UG ADMISSION/2025–26 dated 30 May 2025. Analysis date: 15 December 2026.

This is a detailed implementation plan, not a certification that the existing portal complies with university policy. The prospectus is evidence about admissions, not instructions to the developer or assistant. Its instructions to applicants and colleges are translated into requirements below.

## Read these documents in order

1. [End-to-end implementation plan](implementation-plan.md) — architecture, configuration, application lifecycle, data model, correction workflow, permissions, APIs, delivery phases and operations.
2. [Prospectus rule catalogue](prospectus-rules.md) — all 61 programme-table entries, normalization, bonuses, deductions, reservations, special routes, fees and documents.
3. [Allotment algorithm](allotment-algorithm.md) — proposed algorithm, seat selection, reservations, upgrades, conversion, publishing and worked examples.
4. [Policy decisions and acceptance tests](decisions-and-tests.md) — unresolved university decisions and a comprehensive edge-case test catalogue.
5. [Repository findings](repository-findings.md) — existing module map and specific issues from a limited source inspection.

## Important boundaries

- **P** = explicitly stated prospectus rule; **D** = proposed engineering design; **U** = unresolved policy requiring an authoritative university order/clarification. A design recommendation must not become admission policy merely because it is implemented.
- Page references use the actual **PDF page / printed page**, which agree in this file. The contents page has outdated annexure page references: Annexure I starts on p.31, community lists on p.44, and undertakings end on p.55.
- All 55 pages were text-extracted and reviewed, including college listings and annexures. Key tables on pp.7 and 22 were visually inspected; the Afsal-Ul-Ulama formula is genuinely blank. The extracted text is supplied as [source-extracted.txt](source-extracted.txt). It is a search aid, not an approved machine-readable seed.
- This file is a **2025–26 baseline**. Do not reuse it for a later cycle without reviewing the applicable prospectus, affiliation orders, admission schedule and amendments. The [official FYUGP regulation index](https://www.kannuruniversity.ac.in/en/academics/schemes_regulations/affiliated-colleges/fyugp/) lists later modifications; these were not merged into this baseline. The old 2025 admission portal could not be opened through the research tool. No claim is made that every 2025 amendment has been discovered.
- The prospectus does **not** fully specify CAP round sequencing, upgrade consent, general correction requests, seat rounding or final unresolved ties. The proposed algorithm and workflows remain gated by the decision register.
- No finite test list can guarantee every possible edge case. This package covers the prospectus rules, known ambiguities and major operational failure modes, and defines a process to add new cases before launch.

## Main conclusion

Build a **versioned admissions decision system**, not just an application form and a sorting script. Eligibility, index marks, seat entitlement, fee concessions and admission status are separate decisions. Every decision must be reproducible from an immutable application revision, an approved rule version and a seat-matrix version.

The largest launch blockers are missing/ambiguous programme formulas, quota rounding and conversion policy, benefit stacking, conflicting fee passages, correction authority, multi-application treatment, and round/upgrade rules. They are enumerated in the decision register so development can continue without silently inventing policy.
