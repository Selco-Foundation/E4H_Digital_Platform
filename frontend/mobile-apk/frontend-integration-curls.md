# New APIs – curls for frontend integration

Branch: `rectification_dev`.

```bash
export HOST='https://saura-emitra.selcofoundation.org'
export TOKEN='<auth-token>'
```

All endpoints are `POST`, with the usual DIGIT `RequestInfo`. The user is always taken from the token: every result is limited to the logged-in user's assignments. Dates are **epoch milliseconds**.

---

## 1. Installation – OTP for an activity facility

The OTP is sent by SMS to the facility's POC (`facility.facilityDetails.pocContact`).

### 1.1 Generate OTP

```bash
curl --location "$HOST/activity/v1/activities/_generate-otp" \
  --header 'Content-Type: application/json' \
  --data '{
    "RequestInfo": { "apiId": "Rainmaker", "authToken": "'"$TOKEN"'" },
    "activityFacilityId": "<activityFacilityId>"
  }'
```

`200` response:
```json
{ "ResponseInfo": {...}, "sent": true, "maskedMobile": "******3210", "resendAfterSeconds": 30 }
```

`429` response, when sending is rate-limited:
```json
{ "sent": false, "errorCode": "OTP_RESEND_TOO_SOON", "resendAfterSeconds": 18 }
```

`errorCode` is one of:
- `OTP_RESEND_TOO_SOON`: wait `resendAfterSeconds` before sending again.
- `OTP_SEND_LIMIT_REACHED`: 5 sends per hour.

Business errors:
- `ACTIVITY_FACILITY_NOT_FOUND`: unknown facility, or not assigned to the user.
- `POC_CONTACT_NOT_FOUND`: the facility has no POC number.

### 1.2 Resend OTP

The body is the same as Generate OTP, and so is the rate limit. Show the "Resend" button again only after `resendAfterSeconds`.

```bash
curl --location "$HOST/activity/v1/activities/_resend-otp" \
  --header 'Content-Type: application/json' \
  --data '{
    "RequestInfo": { "apiId": "Rainmaker", "authToken": "'"$TOKEN"'" },
    "activityFacilityId": "<activityFacilityId>"
  }'
```

### 1.3 Validate OTP

```bash
curl --location "$HOST/activity/v1/activities/_validate-otp" \
  --header 'Content-Type: application/json' \
  --data '{
    "RequestInfo": { "apiId": "Rainmaker", "authToken": "'"$TOKEN"'" },
    "activityFacilityId": "<activityFacilityId>",
    "otp": "1234"
  }'
```

The response is always `200`. Read the `valid` field:
```json
{ "ResponseInfo": {...}, "valid": true }
{ "ResponseInfo": {...}, "valid": false, "errorCode": "OTP_INVALID", "remainingAttempts": 3 }
```

`errorCode` is one of:
- `OTP_INVALID`: wrong code.
- `OTP_EXPIRED`: the code was valid for 5 minutes; generate a new one.
- `OTP_TOO_MANY_ATTEMPTS`: 5 attempts used up; generate a new one.

> Test environments can use a default OTP mode (`activity.otp.default.enabled=true`). In that mode no SMS is sent and the code is `1234`.

---

## 2. Installation – Download Reports

Both endpoints take the same `criteria`. All fields are optional:

| Field | Description |
|---|---|
| `approvedFrom` / `approvedTo` | Range on the **APPROVED_BY_QC_SPOC approval date** (epoch ms). For 7 days, 30 days or 3 months, send `approvedFrom = now - N` and `approvedTo = now`. |
| `projectIds` | Project ids. |
| `districtCodes` | District boundary codes, for example `India_Karnataka_Tumkur`. A block code also works. |

`approvedFrom > approvedTo` → `INVALID_DATE_RANGE` error.

### 2.1 Count (for the "Download N reports" label)

```bash
curl --location "$HOST/activity/v1/activities/installation-report/_count?tenantId=in" \
  --header 'Content-Type: application/json' \
  --data '{
    "RequestInfo": { "apiId": "Rainmaker", "authToken": "'"$TOKEN"'" },
    "criteria": {
      "approvedFrom": 1794614400000,
      "approvedTo": 1797206400000,
      "projectIds": ["<projectId>"],
      "districtCodes": ["India_Karnataka_Tumkur"]
    }
  }'
```

Response:
```json
{ "ResponseInfo": {...}, "count": 12 }
```

### 2.2 Download (list of PDFs to fetch from filestore)

```bash
curl --location "$HOST/activity/v1/activities/installation-report/_download?tenantId=in" \
  --header 'Content-Type: application/json' \
  --data '{
    "RequestInfo": { "apiId": "Rainmaker", "authToken": "'"$TOKEN"'" },
    "criteria": {
      "approvedFrom": 1794614400000,
      "approvedTo": 1797206400000,
      "projectIds": ["<projectId>"],
      "districtCodes": ["India_Karnataka_Tumkur"]
    }
  }'
```

Response:
```json
{
  "ResponseInfo": {...},
  "reports": [
    {
      "activityFacilityId": "...",
      "facilityName": "PHC Kunigal",
      "filestoreId": "...",
      "projectId": "...",
      "projectName": "...",
      "approvedAt": 1796500000000
    }
  ],
  "totalCount": 12,
  "missingReportCount": 0,
  "truncated": false
}
```

- Fetch each PDF from filestore with the usual call: `GET $HOST/filestore/v1/files/url?tenantId=in&fileStoreIds=<filestoreId>`. This lets you show progress file by file and resume a download.
- `missingReportCount` is the number of approved facilities that have no generated PDF yet.
- `truncated: true` means more than 500 reports matched. Ask the user to narrow the filters.

---

## 3. Home – Installation tab counts

```bash
curl --location "$HOST/activity/v1/activities/_summary?tenantId=in" \
  --header 'Content-Type: application/json' \
  --data '{
    "RequestInfo": { "apiId": "Rainmaker", "authToken": "'"$TOKEN"'" },
    "ActivityFacility": { "tenantId": "in" }
  }'
```

Response:
```json
{
  "ResponseInfo": {...},
  "total": 42,
  "projectCount": 3,
  "installation": { "due": 10, "assigned": 6, "pendingApproval": 5, "rejected": 2, "approved": 25 },
  "supervisor":   { "forReview": 5, "assignedToMe": 4, "submitted": 7, "rejectedByQc": 1, "approvedByQc": 12 },
  "statusCounts": { "ASSIGNED_TO_FIELD_STAFF": 6, "SUBMITTED_BY_FIELD_STAFF": 5, "...": 0 }
}
```

| Card | Field | Statuses counted |
|---|---|---|
| Due Installations | `installation.due` | ASSIGNED_TO_FIELD_STAFF + ASSIGNED_TO_FIELD_SUPERVISOR |
| Assigned | `installation.assigned` | ASSIGNED_TO_FIELD_STAFF |
| Pending approval | `installation.pendingApproval` | SUBMITTED_BY_FIELD_STAFF |
| Rejected | `installation.rejected` | REJECTED_BY_FIELD_SUPERVISOR + REJECTED_BY_QC_SPOC |
| Approved | `installation.approved` | APPROVED_BY_SUPERVISOR + SUBMITTED_BY_SUPERVISOR + PENDING_APPROVAL_FLAGGED_FOR_QC + APPROVED_BY_QC_SPOC |
| Projects | `projectCount` | Number of distinct projects. Absent if field-planner does not respond. |

- `supervisor` is returned only to users with the role `INSTALLATION_REPORT_PART_B_EDITOR`. Its fields:
  - `forReview`: SUBMITTED_BY_FIELD_STAFF
  - `assignedToMe`: ASSIGNED_TO_FIELD_SUPERVISOR
  - `submitted`: SUBMITTED_BY_SUPERVISOR
  - `rejectedByQc`: REJECTED_BY_QC_SPOC
  - `approvedByQc`: APPROVED_BY_QC_SPOC
- "Bookmarked" stays local to the app.

---

## 4. Home – AMC tab counts

```bash
curl --location "$HOST/asset-amc/v1/visit/_summary?tenantId=in" \
  --header 'Content-Type: application/json' \
  --data '{
    "RequestInfo": { "apiId": "Rainmaker", "authToken": "'"$TOKEN"'" },
    "searchCriteria": { "tenantId": "in" }
  }'
```

Response:
```json
{
  "ResponseInfo": {...},
  "total": 30,
  "due": 8,
  "assigned": 5,
  "delayed": 3,
  "pendingApproval": 4,
  "pendingCode": 2,
  "rejected": 1,
  "approved": 10,
  "statusCounts": { "PENDING_OTP_APPROVAL": 2, "...": 0 }
}
```

- `pendingCode` counts visits in the `PENDING_OTP_APPROVAL` status.
- `delayed` uses the same rule as the existing `delayed=true` filter of `/v1/visit/_search`: the scheduled date is past and the visit is neither EXPIRED nor APPROVED. Clicking the card can therefore open `_search` with `delayed: true`.
