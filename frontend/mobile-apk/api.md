# E4H new UI: backend API requirements

Dec 9, 2026 · @beehyvcludeeselco21

## Summary

The new E4H mobile UI needs 3 new endpoints and changes to 3 existing ones. Everything else in the design runs on APIs we already call. This list compares the new prototype (`E4H-Prototype.html` and the E4H Design System) with the current mobile app and the backend source on `mobile-to-develop` (1 Dec 2026).

The new UI is for field staff doing installation and AMC visits. It covers Home counts, an Installations list with search, sort and filter, a 7-step report (Batteries, Inverter/PCU, Solar Panels, Bill of Material, System Parameters, Photos, Invoice and Send), field-level fixes after rejection, report download, Help, and 5 languages.

Supervisors move to the new UI too. The prototype shows only field staff screens, but both roles will use the new design. The Warranty Card, Asset Handover Document and Installation Completion Certificate stay in the report. The design left them out to keep the mock-up short, and they keep using today's document uploads.

| # | Ask | Type | Service | Priority |
| --- | --- | --- | --- | --- |
| N1 | Installation completion code: send, resend, validate | New | field-planner-activity | Must |
| N2 | Bulk download of approved reports (count + file) | New | field-planner-activity | Must |
| N3 | Filter options for the logged-in user | New | field-planner-activity | Must |
| N4 | Home summary counts in one call | New | activity + amc-scheduler | Nice to have |
| C1 | `activities/_search`: text search, filters, sort | Change | field-planner-activity | Must |
| C2 | Field-level rejection flags | Change | field-planner-activity (+ web reviewer UI) | Must |
| C3 | Manufacturer invoice file + number in the report | Change | field-planner-activity (+ report PDF) | Must |

## New APIs

### N1. Installation completion code (OTP to the end user)

On the last step, Invoice and Send, the technician taps Send code. The end user (facility POC) gets a 4-digit code by SMS and reads it out. The technician types it in and taps Verify and send. Resend unlocks after 30 seconds. A wrong code shows "This code doesn't match. Ask the end user to check the SMS." On the E4H backend, `field-planner-activity` has no OTP endpoint today. `asset-amc` has `visit/_resend_otp` for AMC only.

Proposed:

- `POST /activity/v1/activities/_generate-otp`: body `{ activityFacilityId }`; sends the SMS to `facility.facilityDetails.pocContact`; returns `{ sent: true, maskedMobile, resendAfterSeconds }`.
- `POST /activity/v1/activities/_resend-otp`: same body; rate-limited the same way.
- `POST /activity/v1/activities/_validate-otp`: body `{ activityFacilityId, otp }`; returns `{ valid: true|false }` plus an error code for expired or too many tries.
- Code lifetime, retry limit and a DEV bypass code (as AMC has) are your call. Please tell us the values.

The completion code works online only. Send, resend and verify all need network. The app blocks Verify and send while offline, even for a bookmarked report. Every other step can still be filled offline.

### N2. Bulk download of approved reports

Download Reports lets the technician pick:

- approved in: last 7 days, last 30 days, last 3 months, or a From–To range
- one or more projects
- one or more districts

The button then reads "Download 12 reports" before they tap it. Today `installation-report/fieldplan/_search` and `installation-report/project/_search` only take one field plan or one project. They don't take the user's own reports, a date range or districts.

Proposed:

- `POST /activity/v1/activities/installation-report/_count`: criteria `{ approvedFrom, approvedTo, projectIds[], districtCodes[] }`, scoped to the logged-in user's assignments; returns `{ count }`.
- `POST /activity/v1/activities/installation-report/_download`: same criteria; returns one filestore id for a ZIP of the `INSTALLATION_REPORT_BOM` PDFs, or the list of `{ activityFacilityId, facilityName, filestoreId }` if a ZIP is too heavy. Tell us which you prefer.
- "Approved in" means the date of the approval transition (`APPROVED_BY_SUPERVISOR` or `APPROVED_BY_QC_SPOC`), not last-modified time.

### N3. Filter options for the logged-in user

The Filter sheet has five categories: Project, Asset (system type), District, Block, and Date. Each category has a search box, and should list only values found in this user's assigned installations.

Proposed: `POST /activity/v1/activities/_filter-options` returning `{ projects:[{id,name}], systemTypes:[code], districts:[{code,name}], blocks:[{code,name,districtCode}] }` for the caller's assignments. Names should be localized boundary names.

### N4. Home summary counts (nice to have)

Home shows these counts:

- Installation tab: Due Installations, Assigned, Approved, Pending approval, Rejected, Projects (distinct projects), Bookmarked (local)
- AMC tab: Due AMCs, Assigned, Delayed, Pending approval, Pending code, Rejected, Approved

We can build these today with one `_search` per status (`limit=0`) on activities and AMC visits, about 10 calls. One call would be faster on weak networks. Proposed: `POST /activity/v1/activities/_summary` returning counts by status group plus `projectCount`, and `POST /asset-amc/v1/visit/_summary` returning counts including `delayed` and `PENDING_OTP_APPROVAL`, both scoped to the caller. For a supervisor, the activity summary should also count their own groups: For review (`SUBMITTED_BY_FIELD_STAFF`), Assigned to me (`ASSIGNED_TO_FIELD_SUPERVISOR`), Submitted (`SUBMITTED_BY_SUPERVISOR`), Rejected by QC (`REJECTED_BY_QC_SPOC`) and Approved by QC (`APPROVED_BY_QC_SPOC`).

## Changes to existing APIs

### C1. `activities/_search`: text search, filters and sort

The Installations list has 4 tabs: Assigned, Approved, Pending approval, Rejected. It pages from the server and supports search, sort and filter. Today `ActivityFacilitySearchCriteria` only matches `facilityName` (`LIKE`) and exact `boundaryCodes`. It only sorts by `lastModifiedTime` ASC/DESC.

| Need in the UI | Today | Ask |
| --- | --- | --- |
| Search box "Search end users" | `facilityName` only | `searchText` matched (case-insensitive) on facility name, `facilityDetails.pocName`, district, block, village |
| Filter: Project | only via `fieldPlanId` | `projectIds[]` |
| Filter: Asset | none | `systemTypes[]` (`facilityDetails.systemType`) |
| Filter: District / Block | exact `boundaryCodes` on the facility's own code | `districtCodes[]`, `blockCodes[]` that also match facilities in child boundaries |
| Filter: Date (last 7 / 30 days / 3 months) | `lastChangedSince` (last modified) | `startDateFrom` / `startDateTo` on the date shown as Start Date on the card (please confirm which field) |
| Sort | `sortDirection` on last modified | `sortBy`: `START_DATE` (asc/desc), `POC_NAME` (A–Z), `PLACE` (district, block, village) |

The same criteria should also work with the count query, so tab counts and the "N installations" line stay correct.

### C2. Field-level rejection flags

After a rejection, the report shows:

- a banner with the rejected date and an overall reason
- each step marked Needs fix
- under each flagged item, the reviewer's own note

Examples of flagged items:

- "Battery 2 serial number: Doesn't match the label in the photo"
- the ACDB photo set: "Photos are blurry"
- one reading: "24.8 V is too low for this battery bank"

Only the flagged fields can be edited. Resubmit unlocks when every flag is fixed. Today a rejection stores `Comment { commentMessage, assetType }`, which is one comment per asset type, so we can't point at one unit, one photo category or one form field.

Ask:

- Add to `Comment` (or a new `flags` list on the rejection transaction): `section` (`BATTERY` / `INVERTER` / `PANEL` / `BOM` / `SYSTEM_PARAMETERS` / `PHOTOS` / `INVOICE`), `targetId` (asset id, installation-image code, or BOM / system-parameter form field key), `fieldKey` (for example `serialNumber`, `photo`) and `message`. Keep `reason` as the overall reason.
- Return them in `activities/_search` under the latest REJECT transaction, as comments are returned today.
- The rejection on web (QC SPOC) and mobile (supervisor) must let the reviewer pick fields. That is web and backend work outside the mobile app.
- Resubmit: the app will only update the changed assets, BOM keys and documents, using the existing `asset/_update`, `bom/_update` and `workflow/update`. Please confirm nothing else is needed, for example the regenerated report PDF.

### C3. Manufacturer invoice in the report

Step 7 asks for:

- a manufacturer invoice file (photo or PDF)
- a manufacturer invoice number (text, for example INV-30981)

Neither exists in the current flow. Ask:

- accept a workflow document of type `MANUFACTURER_INVOICE` (image or PDF) on `SUBMIT_REPORT_A`
- store `invoiceNumber` (for example in `activityFacility.additionalDetails` or the BOM)
- validate that both are present on submit
- show both in the `INSTALLATION_REPORT_BOM` PDF and in the web review screen

## Already covered by existing APIs

No backend work is needed for these parts of the design.

| Design feature | API used |
| --- | --- |
| Login with user ID and password, Remember me, Log out | `user/oauth/token` (Remember me is local) |
| Name in the side menu | user search (existing `UserModel`) |
| Installation card details: facility, district, block, end user, system type, project | `activities/_search` (facility, `facilityDetails.pocName` / `pocContact`, field plan project) |
| Batteries, Inverter/PCU, Solar Panels: count, serial number (typed or scanned), photo, warranty | `asset-registry/v1/asset/_create`, `_update`, `filestore/v1/files` |
| Fields marked "Filled for you" (make, capacity, warranty start date) | activity `additionalDetails` battery / inverter / panel |
| Bill of Material and System Parameters (array details, readings, settings) | `activity/v1/bom/_create`, `_update`, `_search` + MDMS `AssetForm.*` |
| Photos step with named photo groups and geotags | MDMS `common-masters.InstallationImages` + filestore + workflow documents |
| Submit, Waiting to sync, Submit later, Try again | `activities/workflow/update` (`SUBMIT_REPORT_A`) + existing offline queue |
| Rejected date and overall reason | `activities/_search` transactions and process instances |
| Download one approved report | `INSTALLATION_REPORT_BOM` document on the workflow + filestore URL |
| Bookmarks (work offline) | local only |
| AMC counts and list: Assigned, Delayed, Pending approval, Pending code, Rejected, Approved | `asset-amc/v1/visit/_search` (`statuses`, `delayed`, `districts`, `blocks`, `projectsIds`) |
| AMC completion code resend | `asset-amc/v1/visit/_resend_otp` |
| Localization and MDMS | `localization/messages/v1/_search`, `egov-mdms-service/v2/_search` |

Supervisor flows and the report documents also keep their current APIs:

- reviewing field staff reports, editing them, approving (`SUBMIT_REPORT_B`) and sending back
- the Specification step
- the Warranty Card, Asset Handover Document and Installation Completion Certificate uploads

The only supervisor change is the field-level flags in C2.

## Open questions

- [ ] N2: one ZIP filestore id, or a list of PDF filestore ids?
- [ ] N1: code lifetime, retry limit and the DEV bypass code?
- [ ] Card "Start Date": which field is it (`scheduledAt`, `activatedAt` or the field plan start)? The Date filter and sort depend on it.
- [ ] The prototype's Asset filter sample values (Solar system, Inkjet printer, Roti machine) look like placeholders. For E4H, should this filter be the system type?
- [ ] Home "Projects" tile: the prototype shows Coming soon. Is a projects list planned, and from which API?
- [ ] C2: the mobile supervisor will flag fields in the new UI. Will QC SPOC on web flag fields too, or keep reasons per asset type?