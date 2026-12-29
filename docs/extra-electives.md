# Electives and student choices

A choice is a college and course together. An elective is a subject on the school marksheet. The two limits are independent.

## Set the maximum number of college choices

The default is 20 per application. An administrator can change it with `PUT /system/admin/settings`.

```json
{"key":"MAX_OPTIONS_PER_APPLICATION","dataType":"NUMBER","value":"20"}
```

Use a positive whole number as a string. Read the current limit with `GET /applicant-option/option-limit`. It returns `{"maxOptions":20}` by default. Load it when opening the choice form. Rank choices from 1 without repeats or gaps. Saving choices, final submission and approved choice edits check the current database value. Lowering the limit does not delete old choices. Drafts over the new limit must be shortened before submission. Avoid changing this during a live selection process.

## Academic marks

Students submit one set of subjects. Configure minSubject and maxSubject for each section. Set both to the same number when a board requires a fixed count. All qualifying marks must fit the board maximum. The portal checks the same subjects for every programme and never selects a different group for a higher score.

Run the SingleTranscript migration before deploying. It sets both limits to the former evaluation count for sections that used combinations. If existing transcripts have a different number of submitted subjects, review them before migration. Keep the original records and obtain the approved qualifying set. Review affected scores before publishing ranks.
