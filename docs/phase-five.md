# Phase 5 — General and category rank lists

A student competes for general merit regardless of reservation. Each college and course gets its own list. The second list groups the same students by their recorded reservation category. A category position alone does not grant a seat. The review also shows the relative merit order of PwBD applicants, using the general ranking without giving any additional points for degree of disability. Physical suitability and quota entitlement are separate admission checks. Sports selection has different rules and is outside this CAP list.

## What the administrator does

Use the admin/rank-lists prefix for all routes. All actions require an administrator login.

1. Finish corrections before generation. Any submitted or under-review correction, option request awaiting approval or unlocked option edit blocks generation across the portal. Only locked, paid, submitted or verified applications with active options and completed eligible indices enter the lists.
2. POST generate/college-courses/{collegeCourseId}/general. This creates both lists and returns a runId. The earlier category generation route is an alternative entry point. Calling both separately creates a replacement pending review. For a batch use POST generate/general with an array named collegeCourseIds, or omit the field for active offerings. The batch response counts distinct requested offerings, including jobs already queued.
3. GET college-courses/{collegeCourseId}/status shows queue state and recent runs. GET runs/{runId}/review shows the general, category and PwBD lists and students whose merit is still tied. Pending means ready for review. The old approved pair stays available while a replacement is being reviewed.
4. POST college-courses/{collegeCourseId}/runs/{runId}/approve checks the records again. Both lists become completed together, and the previous pair becomes superseded. Only the current approved pair can enter allotment. A pending or failed replacement never becomes active by itself.
5. After an edit, let the existing option and index workflow finish before regenerating affected lists. Generation, approval and allotment read stored scores. They never run eligibility formulas or write to applicant_indices. A completed score remains authoritative until the index workflow replaces it.

MySQL writes both lists directly from stored scores. During generation the API receives counts only. The review route retrieves the applicant rows on request.

## Merit order

Section 7.3 on pages 25–26 uses index, opted subject, English and then older date of birth. Marks are stored to ten decimal places. The subject and English use the common 200 scale. If all four criteria match, the portal puts the lower application number first. This final criterion is a local policy beyond section 7.3. Generation and approval use the same order.

The existing course field tieBreakerSubjectName takes a canonical subject code. A missing optional mark contributes zero when academic eligibility allows it. A course without a configured subject goes directly to English. Check these mappings before approval. They are implementation choices inferred from subject names and course rules. The prospectus does not supply this code table.

| Course | Subject code |
|---|---|
| BSC-MATHS | MATH |
| BSC-PHY | PHY |
| BSC-CHEM | CHEM |
| BSC-ZOO | BIO |
| BSC-BOT | BIO |
| BSC-GEOL | GEOL |
| BSC-GEOG | GEO |
| BSC-HSC | HOME_SCI |
| BSC-STAT | MATH |
| BSC-POLYCHEM | CHEM |
| BSC-PSY | PSY |
| BSC-MICRO | BIO |
| BSC-PLANTSCI | BIO |
| BSC-FORESTRY | BIO |
| BSC-BIOINFO | BIO |
| BSC-BIOTECH | BIO |
| BSC-COMPMATHS | MATH |
| BSC-LIFESCI-COMPBIO | BIO |
| BA-ECO | ECO |
| BA-DEVECO | ECO |
| BA-HIST | HIST |
| BA-POLSCI | POL_SCI |
| BA-MAL | MAL |
| BA-HIN | HIN |
| BA-SANS | SAN |
| BA-KAN | KAN |
| BA-ARABIC | ARA |
| BA-FUNC-HIN | HIN |
| BA-ENG | ENG |
| BA-FUNC-ENG | ENG |
| BA-ECO-A | ECO |
| BA-ECO-B | ECO |

Open CAP courses without a configured subject

BSC-BIOCHEM, BSC-ELEC, BSC-HMCT, BSC-FOODTECH, BSC-PSYNEURO, BSC-GEOINFO, BSC-CS, BSC-CS-AIML, ISC-CS-AIML, BCA, BSC-CFD, BSC-AIML, BSC-CYBERSEC, BA-ARABIC-ISLHIST, BA-URDU-ISLHIST, BA-PHIL, BSW, BA-SS-HIST, BA-SS-ECO, BCOM-FINANCE, BCOM-COOP, BCOM-MARKETING, BCOM-COMPAPP, BCOM-LOGISTICS, BTTM, BBA, BBA-TTM, BBA-RETAIL, BBA-AVIATION-HOSPITALITY, BBA-AVIATION-AIRPORT, BBA-HOSPITAL-ADMIN, BBA-LOGISTICS, BMMC, BCOM-FINANCE-ADDL, BCOM-COOP-ADDL

## Deployment

Pause rank and allotment workers. Apply migration 1798600000000 after the earlier migrations and before serving the updated code. It rebuilds normalized English marks from the saved subject scores. Regenerate and approve affected lists before allotment. Back up data and run the Phase 5 migration 1798500000000 on staging before deployment. It increases decimal precision, adds approval identity and marks old independent runs superseded. Original rows remain for history. Rolling back cannot restore their approval. Review the guarded course upgrade in course-rule-rollout.md, including existing custom tie subjects. Refresh completed indices changed by the new mapping. Generate and approve new pairs before enabling allotment. Use a maintenance window without applicant edits during final generation and allocation. Exercise Redis retries and test timing with realistic volumes before release.
