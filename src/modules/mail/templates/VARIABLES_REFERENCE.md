# Admission Email Templates — Handlebars Variables Reference

All templates share a set of **common variables** plus template-specific ones listed below.

---

## Common Variables (used in all templates)

| Variable            | Description                              | Example                        |
|---------------------|------------------------------------------|--------------------------------|
| `universityName`    | Full name of the university              | "Greenfield University"        |
| `logoUrl`           | URL to university logo image             | "https://cdn.uni.edu/logo.png" |
| `applicantName`     | Full name of the applicant               | "Aisha Rahman"                 |
| `programName`       | Name of the applied program              | "B.Tech Computer Science"      |
| `departmentName`    | Department name                          | "School of Engineering"        |
| `academicYear`      | Academic year of application             | "2025–2026"                    |
| `applicationId`     | Unique application reference             | "APP-20250001"                 |
| `admissionsEmail`   | Admissions contact email                 | "admissions@greenfield.edu"    |
| `admissionsPhone`   | Admissions phone number                  | "+91-9876543210"               |
| `websiteUrl`        | University website URL                   | "https://www.greenfield.edu"   |
| `universityAddress` | University mailing address               | "Greenfield Campus, MG Road"   |
| `officerName`       | Name of the admissions officer           | "Dr. Priya Nair"               |
| `portalLink`        | Applicant/student portal URL             | "https://portal.greenfield.edu"|

---

## Template-Specific Variables

### 01 – Application Received
| Variable       | Description                          |
|----------------|--------------------------------------|
| `intakeMonth`  | Month of intake (e.g., "August")     |
| `reviewDays`   | Expected review duration in days     |

---

### 02 – Application Admitted
| Variable             | Description                                   |
|----------------------|-----------------------------------------------|
| `startDate`          | Program start date                            |
| `scholarshipDetails` | Scholarship info (leave empty if none)        |
| `offerDeadline`      | Deadline to accept the offer                  |
| `confirmationFee`    | Enrollment confirmation fee amount            |

---

### 03 – Application Rejected
No additional variables beyond common ones.

---

### 04 – Document Submission Reminder
| Variable            | Description                                      |
|---------------------|--------------------------------------------------|
| `pendingDocuments`  | Array of pending document names (HBS `{{#each}}`)|
| `documentDeadline`  | Final deadline to upload documents               |

**Example data:**
```json
{
  "pendingDocuments": [
    "Official Transcripts (10th & 12th)",
    "Letter of Recommendation (2 copies)",
    "Statement of Purpose",
    "Passport Copy"
  ],
  "documentDeadline": "15 June 2025"
}
```

---

### 05 – Fee Payment Confirmation
| Variable         | Description                                |
|------------------|--------------------------------------------|
| `transactionId`  | Payment transaction reference              |
| `currency`       | Currency code (e.g., "INR", "USD")         |
| `amountPaid`     | Amount paid                                |
| `paymentDate`    | Date of payment                            |
| `paymentMethod`  | Method used (e.g., "UPI", "Credit Card")   |
| `letterDays`     | Days until enrollment letter is sent       |
| `orientationDate`| Orientation event date                     |
| `classesStartDate`| First day of classes                      |
| `idCardDate`     | Date for ID card collection                |
| `financeEmail`   | Finance team email for disputes            |

---

### 06 – Interview / Entrance Test Invite
| Variable             | Description                                     |
|----------------------|-------------------------------------------------|
| `interviewType`      | Type (e.g., "Panel Interview", "Written Test")  |
| `interviewDate`      | Date of interview/test                          |
| `interviewTime`      | Time of interview/test                          |
| `timezone`           | Timezone (e.g., "IST", "GMT+5:30")              |
| `interviewMode`      | "In-Person" or "Online"                         |
| `venueAddress`       | Venue address (if in-person)                    |
| `meetingLink`        | Video call link (if online)                     |
| `duration`           | Duration in minutes                             |
| `preparationItems`   | Array of additional items to bring/prepare      |
| `rsvpDeadline`       | Deadline to confirm attendance                  |
| `confirmationLink`   | RSVP confirmation link                          |

---

### 07 – Waitlist Notification
| Variable             | Description                                   |
|----------------------|-----------------------------------------------|
| `waitlistPosition`   | Approximate position on waitlist              |
| `waitlistFromMonth`  | Start month of waitlist movement period       |
| `waitlistToMonth`    | End month of waitlist movement period         |
| `confirmDeadline`    | Deadline to confirm waitlist interest         |
| `confirmationLink`   | Link to confirm waitlist status               |

---

### 08 – Enrollment Confirmation
| Variable               | Description                                 |
|------------------------|---------------------------------------------|
| `studentName`          | Full name of the student                    |
| `studentId`            | Assigned student ID                         |
| `studyMode`            | "Full-Time", "Part-Time", or "Online"       |
| `startDate`            | Program start date                          |
| `emailActivationLink`  | Link to activate student email              |
| `registrationDeadline` | Course registration deadline                |
| `orientationDate`      | Orientation date                            |
| `orientationVenue`     | Orientation venue or online link            |
| `idCardLocation`       | Location to collect student ID              |
| `idCardDate`           | Date to collect student ID                  |
| `advisorInitials`      | Advisor initials for avatar (e.g., "PN")    |
| `advisorName`          | Academic advisor full name                  |
| `advisorEmail`         | Academic advisor email address              |

---

## Example JSON Payload (Application Received)

```json
{
  "universityName": "Greenfield University",
  "logoUrl": "https://cdn.greenfield.edu/logo.png",
  "applicantName": "Aisha Rahman",
  "programName": "B.Tech Computer Science",
  "departmentName": "School of Engineering",
  "academicYear": "2025–2026",
  "applicationId": "APP-20250001",
  "intakeMonth": "August",
  "reviewDays": 10,
  "portalLink": "https://portal.greenfield.edu",
  "admissionsEmail": "admissions@greenfield.edu",
  "admissionsPhone": "+91-9876543210",
  "websiteUrl": "https://www.greenfield.edu",
  "universityAddress": "Greenfield Campus, MG Road, Bengaluru - 560001",
  "officerName": "Dr. Priya Nair"
}
```
