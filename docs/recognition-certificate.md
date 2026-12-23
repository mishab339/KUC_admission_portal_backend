# Recognition certificate at admission

Prospectus page 27, clause 9(j). The college checks the original certificate at reporting. There is no compulsory upload during application.

## Board setup

Board creation and updates accept the boolean **requiresRecognitionCertificate**. New boards default to true. The migration marks existing Kerala HSE, VHSE, THSE, CBSE, CISCE, NIOS, Kerala Literacy Mission and State/Central Equivalent codes as exempt. Check any local board codes before deployment. The seed keeps the existing six board configurations. For an exempt qualification recorded under OTHERS, the college records the exemption after inspecting the qualification.

## College actions

Only the college holding the current ALLOTTED seat may use these routes.

1. POST **official-documents/allotments/{allotmentId}/recognition-review** with a JSON body such as {"decision":"VERIFIED"}. Use VERIFIED for a valid original, MISSING for absent proof or INVALID for unacceptable proof. For OTHERS only, NIOS, KERALA_LITERACY_MISSION and STATE_CENTRAL_EQUIVALENT record the exempt basis. The response includes the latest recognitionReview and requiresDefectMemo.
2. If requiresDefectMemo is true, POST **official-documents/allotments/{allotmentId}/recognition-defect-memo** with a future deadline such as {"dueDate":"2030-01-10T12:00:00+05:30"}. This creates a standard memo using the Other document category with a recognition-specific note. Issue once per defect.
3. After valid replacement proof is presented, record VERIFIED. The existing memo must also be cleared through staff review. Verification does not clear an open memo automatically.

## Release checks

Apply migration 1798400000000 before starting the updated API. Confirm the target schema contains education_board and allotments. Test with a real college login, a second college and a pending allotment. The decision service checks recognition before temporary and permanent admission. AdmissionModule is not registered in AppModule. Do not expose the existing decision controller without enforcing ownership and payment verification.
