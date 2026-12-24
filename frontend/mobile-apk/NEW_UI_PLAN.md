# E4H app – work plan

The E4H field app is changed in two phases, in this folder
(`frontend/mobile-apk`, a copy of `mobile` at `9240388bf`; `mobile` stays
untouched):

1. **Phase 1 – new UI** on the existing data layer. Module by module: Login,
   Installation, AMC, Assessment, then switch-over.
2. **Phase 2 – replace the rest step by step** (env, models, database, sync,
   routing, DIGIT packages) under the new screens. The app keeps building and
   stays releasable after every step. No rewrite from scratch.

Design source (outside the repo): `Saura_eMitra/E4H-Design/E4H/`
- `E4H-Prototype.html`: every designed screen, flow and copy text.
- `E4H-Design-System/`: tokens, component guidelines, icons, logos.

The design covers splash, login, home, installations list, bookmarked,
download, the installation report (hub, batteries, panels, BOM, system
parameters, photos, invoice, send), sending results, help, privacy and terms.
**Not in the design** (built by adapting its components and patterns):
forgot password, supervisor review, AMC screens beyond the home counts,
Assessment, rejected-report fixes.

## Decisions

| Topic | Decision |
| --- | --- |
| Shared UI | Local package `packages/field_ui`: tokens, components, screen templates. Pure UI: no bloc, no API, no app or client names. |
| App wiring | `lib/features/<feature>/`: a page per screen that maps blocs/repositories to the `field_ui` screen (data in, callbacks out). |
| Data layer (phase 1) | Reused as is (repositories, models, blocs, offline sync, background service). Phase 2 replaces it under the screens. |
| Brand | Logos and app name come from the app through `FieldBrandScope` (`assets/images/brand/`). |
| MDMS forms | Own renderer in `field_ui` reading the same MDMS schemas (BOM, System Parameters, Specification, AMC, Assessment). `digit_forms_engine` is not used by new screens. |
| Fonts | Poppins (covers Hindi) + Noto Sans Kannada. Telugu/Tamil wait for their files (on hold). |
| Theme | The old DIGIT theme stays global until X1 so old pages keep working; new screens style themselves from field_ui. |
| APIs not built yet | Behind `kNewUiDummyBackend`, each dummy marked `DUMMY-BACKEND`, listed in `NEW_UI_DUMMY_BACKEND.md`. |
| Screens not in the design | Built from existing `field_ui` components and the nearest designed screen's pattern; swapped for a real design if one comes. |
| Login | No "Remember me" (the old app never had it). Privacy consent checkbox as in the old app: shown until accepted once on the phone. "Trouble logging in? Visit the Help Section" at the bottom. |
| Completion code | Online only. |
| Warranty card, handover document, completion certificate | Stay in the report (left out of the design for space). |

## Phase 1 – new UI

Tick a part when it is merged. Each part leaves the app building.
**Build** = Claude writing it; **Test** = your time on a phone, reporting and
re-checking fixes. P0–P5 (about 8,300 lines) took about 7 hours to build.

### Done

- [x] **P0 Setup**: copy, `field_ui` package, tokens, icons, theme, plan, skill.
- [x] **P1 Fonts + brand**: font files, `FieldBrandScope` (`lib/features/brand/app_brand.dart`).
- [x] **P2 Core components**: Button, IconButton, Input, SearchBar, Dropdown, Checkbox, Radio, Switch, Chip, Tag, Toast, Alert, Notice, Modal, BottomSheet, ProgressBar/Stepper, EmptyState, ResultState, StatusSteps. Catalogue in `packages/field_ui/README.md`.
- [x] **P3 Navigation + layout**: AppHeader, BottomNav, SideNav, PageTitle, SectionHeading, Tabs, Card, SectionCard, LanguageMenu, DatePicker, TimePicker.
- [x] **P4 Shell**: splash, login, home (role aware), side menu, logout, language switch.
  - Routes: `FieldSplashRoute` (start), `FieldLoginRoute`, `FieldHomeRoute`. Old Welcome/Login/Home/RoleSelection stay registered but unused.
- [x] **P5 Installations list**: tabs, search, sort, filter sheet, cards, bookmarks, empty states.
  - `lib/features/installations/`: `FieldInstallationsRoute(initialTab)` + `FieldBookmarkedRoute`.
  - Card actions still open the old report screens (`installation_actions.dart`) until I1 / I6 / I8.
  - Search is server-side (end user name only). Filters, filter options and name/place sort are dummies on loaded pages.
  - Project filter hidden (`kShowProjectFilter` = false in `lib/features/new_ui_flags.dart`) until the project / installation plan names are improved. Code kept; set it to true to bring it back.
  - Speed (2026-12-17): only the open tab loads its list; the other tabs fetch just their number (`limit=0`) and load when opened. Replies for an older search are ignored. A list record is about 240 KB (full `workflow` history + `fieldPlan`), so 10 records can be 1.3 MB: backend ask for a lighter list reply.

### Login

- [x] **L1 Login screen fixes** (build 0.5 h · test 0.25 d)
  - "Remember me" and the remembered user ID removed (field_ui `onSubmit(userId, password)`).
  - Privacy consent checkbox: old rule kept (shown until accepted once on this phone); it now sits above Log in. To test: fresh install or clear app data, since the old app's acceptance on the same phone hides it.
  - "Trouble logging in? Visit the Help Section" at the bottom opens Help (L3). Consent links open the new Privacy / Terms pages.
- [x] **L2 Forgot password** (not in the design) (build 1.5 h · test 0.5 d)
  - `lib/features/auth/forgot_password_page.dart` (`FieldForgotPasswordRoute`): one page, three steps (mobile number → 4-digit OTP → new password twice) on the old `UserOtpBloc` and APIs. Back goes one step back. Adds "Resend OTP" (same send-OTP call).
  - New field_ui `FieldCodeInput` (design card CodeInput), reused later for the completion code (I4).
  - Old ForgotPassword / EnterOtp / SetupNewPassword routes stay registered but unused.
- [x] **L3 Help, Privacy, Terms** (build 1 h · test 0.25 d)
  - `FieldHelpRoute`, `FieldLegalRoute(kind)` registered in both the signed-out and signed-in route groups. Guest: logo + language only; signed in: menu + bottom bar (no tab selected).
  - New field_ui `FieldHelpCard`, `FieldContactButton`, `FieldAccordion`.
  - Waiting on answers: the real CRM toll-free number (`kHelpTollFreeNumber` in `help_page.dart`; the design's number is a sample, so the card says "will be added soon"); walkthrough video files (card says "coming soon"). Privacy / Terms (2026-12-16): drawn in the design's card from the same data the web portal shows: MDMS `commonUiConfig.PrivacyPolicy` (record `E4H`) and `commonUiConfig.TermsOfUse` (record `E4H_TOU`) hold the structure as keys, the texts are in `rainmaker-common` (en_IN only for now; with no English fallback, other languages show the keys until translated). Kept on the phone for offline (`lib/features/shell/policy_document.dart`, field_ui `FieldPolicyDocument`). No backend change.
- **Checkpoint**: every role goes splash → login → home; forgot password end to end; logout; language switch.

### Installation – field staff

- [x] **I1a Report hub** (build 1 h · test 0.5 d)
  - `lib/features/report/report_hub_page.dart` (`FieldReportHubRoute`) on field_ui `FieldReportHubScreen`. New and in-progress cards open it instead of the old overall summary.
  - Steps: Batteries, Inverter/ PCU, Solar Panels; the MDMS forms of the installation's system (BOM, System Parameters, …, as many as the system has); Photos; Warranty Card, Asset Handover Document, Installation Completion Certificate; Send for approval.
  - Step state from the phone: units saved → Done, unit flow started → In progress; form saved, photos or file cached → Done; else Not started. Send has no lock yet (the old submit checks everything).
  - On open it runs the old summary's setup (location, asset sync, BOM sync, submission watch). Each step still opens its old page until I1b–I5; Send opens the old summary, which does the submit.
- [x] **I1b Unit steps** (build 2 h · test 1 d)
  - One page per type (`FieldUnitStepRoute(code)`, `lib/features/report/unit_step_page.dart`): details card with count stepper (MDMS AssetCount min/max), Warranty (required for everyone), Battery type, warranty start date, Make and Capacity filled for you (editable on rectification sites), required group photos of all units and optional videos of all units (old media upload); one card per unit with serial (type or scan) and unit photo with location; progress; "Save and next" goes Batteries → Inverter → Panels → hub.
  - Saves to the old tables with the old rules in one transaction (`unit_store.dart`): CacheAssetCount (count, progress 6), CacheAssetDetail, CacheAddNewAsset (replace all, keeps assetId/documentId), CacheMediaUpload images and videos; then `saveCacheSpecification`. Photo sheet: Take photo / Upload from phone, same camera page and compression as the old uploader.
  - Scan button opens the design scan screen (`scan_serial_page.dart` + field_ui `FieldScanScreen`): camera + ML Kit like the old scanner, stops at the first code, "Scan again" / "Use number"; "Type the number" opens a manual entry sheet (also when the camera can't start).
  - Not done: the supervisor's old Specification page (skipped).
  - Resume card on Home done (2026-12-15): the hub remembers the last report with steps left (`resume_store.dart`, per user type); Home shows "Continue where you left" while it is still assigned and not waiting to sync; Continue opens its hub; cleared on send or when all steps are done. Not for rejected reports.
  - Replaces: asset type detail, add new asset, media upload, asset summary (from the hub).
- [x] **I2 MDMS form renderer** (build 3 h · test 1 d)
  - `FieldFormStepRoute` (`lib/features/report/form_step_page.dart`): one screen per form; every MDMS `section` is a collapsible card (first group takes the page label); text, number, phone, dropdown, date, time; help text; read-only "UOM" fields show as the unit after the value; hidden fields keep and save their value; a saved dropdown value missing from today's options still shows. Required = `validations: required` only (as the old engine; the plain `required: true` flag stays ignored). "Save and next" goes through the installation's forms, the last one "Save" returns to the hub.
  - Loads and saves with the old page's steps (`form_store.dart`): cached transformed schema or MDMS doc transformed; values from `getOrCreateInitialFormValuesForSchema`; save = `injectValuesIntoRawDoc` → `saveLocal` → `mergeKvForEntryKey` → prefilled mark. Schema reader (`form_schema.dart`) tested on 3 real forms (fixture) and checked once on all 16 forms of `mobile/bomformschema.json` (26 Nov copy).
  - Not done: inbox / submitted (read-only) forms and AMC still use the old page; check against the live dev forms.
- [x] **I3 Photos + documents** (build 2 h · test 0.5 d)
  - Photo groups from MDMS, camera flow, retake; Documents step: warranty card, handover document, completion certificate; image and PDF viewers.
  - Replaces: installation images, media upload, warranty card, asset handover document, installation completion certificate.
  - Done (2026-12-15): Photos step (design tile grid per MDMS group, Needs N / Done chips, replace, viewer; rectification sites optional) → `photo_step_page.dart`, `photo_store.dart` (CacheInstallationImage; filestore ids kept, so unchanged photos are not uploaded again). Documents step for warranty card, handover, certificate (one screen, Save and next walks the three; up to 3 photos or PDFs, 5 MB each, one needed) → `document_step_page.dart`, `document_store.dart` (old tables). Full-screen viewer for photos and PDFs → `file_viewer_page.dart` + field_ui `FieldViewerScreen`.
  - Not done: rejection notes on photos (old page showed QC comments per group) wait for I6; the old media upload page was already replaced in I1b; inbox / submitted read-only views still use the old pages.
- [x] **I4 Invoice + Send** (build 1.5 h · test 0.25 d)
  - Invoice upload + number; check everything required is filled before Send.
  - Completion code (OTP) dropped by decision (2026-12-15: not in the old app); the OTP APIs in `frontend-integration-curls.md` §1 are not used.
  - Done (2026-12-15): `send_step_page.dart` / `send_store.dart`. Invoice file (photo or PDF) + number, required except on rectification sites, kept in the new `CacheInvoice` table (cleared with the report after a successful submit). Optional "Other documents" card = the old summary's upload (CacheCompletionReport, sent as INSTALLATION_REPORT). Send runs the old summary's checks ("Attention: Finish the other steps first — Still open: …") and the same submit. Progress and result still use the old overlay and success page (I5).
  - Invoice sending is on (2026-12-16, backend confirmed): the file goes as a `MANUFACTURER_INVOICE` workflow document like the other documents, the number as the top-level `invoiceNumber` of `workflow/update`. `kSendInvoiceToBackend` can turn it off.
  - Replaces: submit for approval (the hub no longer opens the old summary).
- [x] **I5 Sending + results** (build 1.5 h · test 0.5 d)
  - Sending progress, sent, not sent (reason + retry), submit later, waiting for network. Unsent prompt on Home uses it.
  - Replaces: sync loading, data save success, submitted save success.
  - Done (2026-12-15): `send_progress_page.dart` (`FieldSendProgressRoute`, `BulkSendingPage`) + field_ui `outcome.dart`. Sending = ring + 4-part timeline mapped from the old submit stages, "Save and send later" leaves while the job keeps running. Sent = timeline + installation card, "Back to reports" (Pending tab) / "Next installation" (New Report tab). Not sent = localized reason, "Try again" (old retry) / "Submit later". No automatic resend exists in the old app, so "later" means the Home unsent prompt, which now opens `BulkSendingPage`.
- [x] **I6 Rejected + fixes** (not in the design) (build 1.5 h · test 0.5 d)
  - Rejection banner, reviewer notes, Needs fix steps, resubmit. Field-level flags are a dummy until the backend API.
  - Done (2026-12-15): `rejection.dart` (reads the latest commented transaction: BATTERY / INVERTER / PANEL → unit step, `INSTALLATION_IMAGE_<code>` → Photos group, anything else → last step; `FixTracker` keeps fixed steps per rejection in shared preferences), `reviewer_notes.dart`, field_ui `FieldStatusNote` / `FieldReviewerNote`. Rejected cards open the hub in fix mode: red "Rejected on <date>" banner (workflow comment, else the reasons), flagged steps Needs fix, the rest Done; step pages show "Reviewer: …" and Save returns to the hub; "All fixes done" note; Re-Submit for Approval unlocks when every flagged step is saved again ("Fix N more steps to resubmit"), runs the old checks, writes back the server completion files and opens the I5 sending screens.
  - Section-level only: comments have no field, so no field flags or field locking (backend C2 dropped). Field staff reports rejected by QC stay view-only on the old page (old rule: the supervisor fixes them). The old "tick every rejection reason" checkboxes are replaced by saving each flagged step.
- [x] **I7 Download** (build 1 h · test 0.25 d)
  - Download one installation for offline work (as designed).
  - Bulk "Download Reports" API is ready (`frontend-integration-curls.md` §2): `installation-report/_count` for "Download N reports" and `installation-report/_download` for the list (`reports[] {activityFacilityId, facilityName, filestoreId, projectId, projectName, approvedAt}`, `missingReportCount`, `truncated` over 500), criteria `approvedFrom/approvedTo` (epoch ms, on the APPROVED_BY_QC_SPOC date), `projectIds`, `districtCodes`; each PDF from filestore one by one.
  - Done (2026-12-15): `download_reports_page.dart` (`FieldDownloadReportsRoute`, from the Approved tab's Download), `report_download.dart`, `report_download_action.dart`. Select Date (Last 7 / 30 days / 3 months + From–To; the widest wins), Select Project, Select District (at least one in each, as designed); the button counts with `_count` ("Download 12 reports"); `_download` then each PDF from filestore one by one ("Downloading 3 of 12"), saved to Downloads/E4H through a new `saveToDownloads` method on the `org.e4h.asset/image_tools` channel (MediaStore on Android 10+, storage permission on 9 and older); "Download Completed" (or partial / failed with Try again for the failed ones); over 500 → "Too many reports"; `missingReportCount` shown. Approved card Download saves that report's INSTALLATION_REPORT_BOM PDF and opens it; no PDF yet → "not ready" message.
  - Hidden (2026-12-21): the old UI has no report download, so `kNewUiDownloadReports` (`new_ui_flags.dart`, default false) hides the card Download, the Approved tab's Download and the Help FAQ about it. The code, route and texts stay; turn on with `--dart-define=NEW_UI_DOWNLOAD_REPORTS=true`.
  - Gap: no filter-options API, so the project and district choices come from the user's approved reports (first 500).
  - Select Project is hidden by the same `kShowProjectFilter` switch; with it off no `projectIds` are sent and only date + district are needed.

### Installation – supervisor (not in the design)

- [x] **I8 Review** (build 3 h · test 1 d)
  - For review tab in the installations list; read-only report view with Edit / Approve / Send back; field flagging (pick a field, note in a sheet, summary + overall reason); Specification step (unit-page pattern, MDMS renderer); documents required on submit; pending approvals 10 at a time.
  - Replaces: inbox, inbox asset summary, specification, send back.
  - Done (2026-12-15), old behaviour as decided: For Review opens a read-only summary (`lib/features/report/review_page.dart`, `FieldReviewRoute`): units (make, warranty, type, each unit's serial, capacity and photo, group photos), every MDMS form as label/value rows, photo groups, warranty / handover / certificate, invoice, other documents. "Add More Details" (old key) opens the report hub as supervisor; its Send submits to QC as before. Approved and pending (not own) records open the same summary without the button, as the old page hid it.
  - Not on mobile (old app had none): Approve, field flags. Send back (Reject per unit type) was in the old app's asset summary; restored 24 Dec 2026 on the review page's unit cards (`reject_sheet.dart`). The old Specification page only showed the system name, so it is skipped. Videos are not listed in the summary.
  - field_ui: `FieldPhotoTiles(readOnly:)`, `FieldFileList`.

### AMC (not in the design beyond the home counts)

- [x] **A1 AMC home + visits list** (build 1.5 h · test 0.5 d)
  - Real AMC counts on Home; AMC tab of the bottom nav; scheduled visits list with tabs and search; select facility.
  - Replaces: AMC home, AMC inbox, AMC select facility.
  - Done (2026-12-15): new AMC list (`lib/features/amc/amc_page.dart`, `FieldAmcRoute`) with the old lists as tabs: New AMC Report (SCHEDULED), Pending OTP Approval, Pending Approval, Rejected, Approved. Server search and newest/oldest sort, bookmarks (old AMC store), offline notice, paging. Cards: AMC number, date (AMC / rejected / approved date), state; New → Start AMC Report; In progress (form saved on the phone) → Continue + Submit for Approval (disabled while a failed send waits, old rule); Pending OTP → Enter end user code; others → View.
  - The bottom nav AMC tab and every Home AMC row open it (each row on its tab; Delayed and Due on New AMC Report). Reports open the new AMC screens (A2 / A3).
  - No filters: the old AMC lists had none (only sort and a bookmarked filter).
- [x] **A2 AMC visit report** (build 3 h · test 0.75 d)
  - Report home, visit OTP (send, resend, verify), visit form on the I2 renderer, media upload (I3 pattern), drafts.
  - Replaces: AMC report home, AMC OTP, AMC dynamic form, AMC media upload, AMC draft.
  - Done (2026-12-15): New / In progress visits open an AMC report hub (`amc_report_hub_page.dart`): AMC Report (the MDMS AMC form on the I2 form screen, through `AmcFormBackend`, same save as the old AMC form), Images (`amc_photos_page.dart`, any number, old selfie hint, old AMC media table), Send for approval (locked until the form is saved; old media page Submit through the background sender, then the code screen). Pending OTP Approval and the card's Submit for Approval open the new code screen (`amc_code_page.dart`: 4 boxes, resend, Submit → Pending Approval tab).
  - Form renderer now applies MDMS `visibilityCondition` (field and page, `page.field` names, the old engine's evaluator): hidden fields are not required, and go back to their default when they have one. Installation forms get the same rule.
  - One screen for the whole AMC form (cards per page / section) instead of one page at a time. View-only and Rejected moved to new screens in A3.
- [x] **A3 AMC send + rework** (build 1 h · test 0.25 d)
  - Send and results (I5 pattern), rejection reasons and rework, failed visits retried.
  - Replaces: AMC rejection reasons, the old view-only AMC form and media pages.
  - Done: `amc_send_page.dart` (Sending with a spinner, since the AMC sender reports no stages; Not sent with Try again / Submit later; sent → end user code). Rejected visits open the AMC hub with the reviewer's reasons as tick boxes (old rule: all ticked before Re-Submit for Approval). Before a resend with no photos on the phone, the server report's photos are saved again (old media page did this). Card "Send again" for a failed send. Pending Approval / Approved open `amc_summary_page.dart` (form answers by page, images).
- [x] **A4 AMC to the final prototype** (2026-12-21)
  - List "AMC Visits": a Delayed tab (server `delayed`), Assigned = due from today (`scheduledDateFrom`); search "Search facilities"; sort Due date soonest / latest, Facility name, Place (on the loaded visits: the server ignores the direction); filter District / Block (server `districts` / `blocks` boundary codes) and Due date (server date range per tab). Old tab names kept.
  - Card (`amc_card_view.dart`): Solar System, Last Service (`lastVisitDate`), Due Date ("· Today"), Approved date; red Delayed chip; first rejection reason; amber "get the code" line on Pending code; Filled % (form, photos of 3 steps); Start / Continue AMC Visit, Enter Code, Fix and resubmit, View Summary.
  - Hub: subtitle "system · place"; steps AMC Report, Images (old names), Code and Send; rework: Resubmit for approval under the steps with "Tick N more reasons". Code and Send page: health staff and phone (filled for you), resend after 30 s, Save and Get Code Later, then Report sent (timeline, visit, Back to AMC Visits / Next AMC Visit).
  - Home: Delayed row opens the Delayed tab; AMC tab has its own "Continue where you left". Bookmarked: Installation / AMC tabs.
  - Kept from the old app: AMC form from MDMS (not the prototype's fixed checklist), any number of images, report sent before the code (the server texts the code on submit), old code-page sentences, summary page for sent visits. Not built: AMC Schedule (no way into it in the prototype), Download on approved AMC cards (the old UI has no AMC download; decided 21 Dec 2026 to keep it out).

### Assessment (not in the design)

- [x] **S1 Assessment home + facilities** (build 1.5 h · test 0.5 d)
  - Work home with remote (ENUMERATOR) and on-site (FIELD_POC) counts, select facility, bookmarks. Assessment-only users land here after login.
  - Replaces: assessment home, assessment work home, assessment select facility.
  - Done: `lib/features/assessment/assessment_page.dart` (`FieldAssessmentRoute`): New Remote / New On-site tabs shown by role, each on the old queue bloc (paging, offline cache, drafted facilities left out), with counts on the tabs, search, newest/oldest, bookmarks per phase, status chip, "Couldn't reach" (No answer / Wrong number → Update status) on remote cards, and a Drafts link with the draft count. Assessment-only users land here (no bottom bar); the side menu opens it for others. No bookmarked-only view (as in AMC).
- [x] **S2 Assessment form + send** (build 2 h · test 0.5 d)
  - Form on the I2 renderer, drafts, send queue, success.
  - Replaces: assessment dynamic form, assessment draft, assessment submission success.
  - Done: the assessment form runs on the I2 form screen through `assessment_form_store.dart` (same schema, defaults and submit request as the old page, built with the old mapper). The form screen gained multi-select (codes kept as "A.B"), "Other" boxes (`ASSESSMENT_OTHER_FOR:`), read-only facility fields, the old field rules (min/max length, min/max, pattern, with the form's messages), a read-only mode and backend errors shown above the form. A send worth retrying is saved as a draft and the form turns read-only (old "frozen draft"). Drafts is a tab of the Assessment list with Sync (sends every pending draft; conflict / no permission marks it Blocked). Success: `assessment_sent_page.dart`. Still old: draft bookmarks (the old Drafts page had them). One screen for the whole form instead of one page at a time; a backend field error is shown as a message, not by jumping to its page.

### Switch-over

- [x] **X1 Switch-over** (build 2 h · test 1 d)
  - New UI for every user and role; old pages, routes and the global DIGIT theme removed; tests for the new screens; full pass on a phone.
  - Built (2026-12-17): all 47 old pages, their routes and path constants, the old scanner page (and its helpers), and 40 old widgets (drawer, navbar, BOM buttons, old cards, uploaders, progress overlay, rectification badge, …) removed with the tests that only covered them. The two route wrappers moved to `lib/router/route_wrappers.dart` (no old navbar/drawer; only the blocs the new screens read). `MaterialApp` uses `buildFieldTheme()`. New tests: `test/features/router_test.dart` (only new-UI routes), `packages/field_ui/test/card_and_code_test.dart`. Phone pass: pending.

### Phase 1 totals

| Module | Build | Test |
| --- | --- | --- |
| Login (L1–L3) | 3 h | 1 d |
| Installation field staff (I1–I7) | 13.5 h | 4 d |
| Installation supervisor (I8) | 3 h | 1 d |
| AMC (A1–A3) | 5.5 h | 1.5 d |
| Assessment (S1–S2) | 3.5 h | 1 d |
| Switch-over (X1) | 2 h | 1 d |
| **Total** | **about 30 h (4 working days)** | **about 9.5 days** |

Building the next part overlaps with testing the last one, so the calendar
follows testing: **about 2 weeks for phase 1.** The code alone fits in a week;
the second week is your testing and the fixes it finds.

## Phase 2 – replace the rest, step by step

Planned in detail (with estimates) when phase 1 is nearly done. The order:

| Step | Replace | With |
| --- | --- | --- |
| R1 | `flutter_dotenv` (`.env`) | `--dart-define-from-file` env files |
| R2 | freezed / json_serializable models | `dart_mappable`, one feature at a time |
| R3 | freezed bloc events and states | sealed classes, with R2 |
| R4 | Isar (29 collections) | drift, one feature at a time, moving unsent data already on phones |
| R5 | `background_service.dart` (tap to sync) | outbox queue + `workmanager` (sends in the background) |
| R6 | `auto_route` | `go_router` |
| R7 | remaining DIGIT packages (`digit_ui_components`, `digit_scanner`) | `field_ui`, `mobile_scanner`, `geolocator` |
| R8 | leftovers | clean-up, tests, release build. Left by X1, unreachable but not UI: `blocs/` app_bloc_observer, cache_amc_media_upload, cache_installation_image, installation_images, role_selection; `model/` entities/project_facility, facilities/facility, individual, project_staff, transaction_reason, transaction_type; `utils/` asset_images, debouncer, facility_list_filter, report_date_label |

`frontend/mobile-ui` (rewrite started 10 Dec, M0–M1) is paused: its env setup,
lint rules and optional Firebase are reused in R1 and R8.

## Status

Update this line at the end of each session.

- 2026-12-11: Plan rewritten for phases (module order: Login, Installation, AMC, Assessment). P0–P5 done. Next: L1 login screen fixes.
- 2026-12-11: L1–L3 built (login fixes, forgot password, Help / Privacy / Terms). field_ui analyze + 14 tests pass; debug APK builds. Next: Login checkpoint on a phone, then I1.
- 2026-12-11: Fixes from phone test: no old theme box inside field_ui inputs; new-look "Loading app data" box and failed view (`FieldMdmsGate`) on Home and Installations; Assigned count includes reports waiting to sync.
- 2026-12-11: Texts follow the old UI: old localisation keys or old direct text where the old UI had the text (tab names: New Report, For review, Approved, Pending Approval, Rejected); `NEW_UI_` keys only for new texts.
- 2026-12-14: Design review fixes: blue help-card border; logged-out logo at the 24px margin; side menu 28px under the status bar with the design lock/file icons; search 32px with 32px Sort/Filter (12/8px gaps); text buttons auto height and first card 8px under the count; card chip/bookmark/chevron 8/4px with 24px icons; details 40/60; due-card label wraps at 90px; no light line under the Home header on fractional-density phones; empty state 15/13px, consent 14/400. Font sizes checked against the prototype CSS.
- 2026-12-14: I1a report hub built; steps open the old pages until I1b–I5.
- 2026-12-14: I1b unit pages built; the hub's Batteries / Inverter / Panels rows open them.
- 2026-12-14: Home counts use `activities/_summary` (one call; cards sum the tab statuses from `statusCounts`; real Projects count) and the AMC tab shows `asset-amc/v1/visit/_summary`; old per-status counts stay as fallback.
- 2026-12-14: I2 form renderer built; the hub's form rows open it.
- 2026-12-14: scan screen gets manual entry; optional videos added to the unit details card.
- 2026-12-14: design scan screen replaces the old scanner page on the unit pages; fixed unit pages keeping the previous type's data and every + showing a spinner.
- 2026-12-14: Installations tabs now copy the old app exactly: New Report = ASSIGNED_TO_FIELD_SUPERVISOR + ASSIGNED_TO_FIELD_STAFF for every role (was one status per role, so supervisors saw 0); field staff Approved again holds SUBMITTED_BY_SUPERVISOR and PENDING_APPROVAL_FLAGGED_FOR_QC; unsent reports on the phone are listed under Pending Approval (old Draft page), not New Report. Pinned by test/features/installation_tabs_test.dart.
- 2026-12-15: I3 done (Photos step, Documents step, file viewer). Next: I4 Invoice + Send.
- 2026-12-15: I4 done (Invoice and Send without completion code; invoice sending switched off until backend confirms). Next: I5 Sending + results.
- 2026-12-15: I5 done (Sending, Sent, Not sent, bulk sending from Home).
- 2026-12-15: I6 done (rejected reports open the hub in fix mode). Next: I7 Download.
- 2026-12-15: I7 done (Download Reports + single report download). Next: I8 Review (supervisor).
- 2026-12-15: Home "Continue where you left" card.
- 2026-12-15: I8 Review: read-only summary + Add More Details.
- 2026-12-15: A1 AMC list (tabs, search, sort, bookmarks).
- 2026-12-15: A2 AMC visit report (hub, form with visibility conditions, images, code).
- 2026-12-16: A3 AMC send + rework (sending screens, rejected rework, Send again, read-only summary). AMC module done.
- 2026-12-16: S1 Assessment list (remote / on-site tabs, couldn't reach, bookmarks, drafts link).
- 2026-12-16: S2 Assessment form, drafts tab with Sync, submitted screen. Assessment module done.
- 2026-12-17: Ported from the old-UI `mobile` branch: BOM sections hidden when `bom_*_applicable` is "No" (report hub + review too), search total taken from the `_search` reply (no second count call), and the removed-facility check before submit (send screen then offers only "Back to reports"). Partial search was already here.
- 2026-12-17: Before X1: the last three cards that opened old screens now open the new read-only summary (`FieldReviewRoute(canEdit: false)`): waiting-to-sync reports and the user's own pending report (were `OverallAssetSummaryRoute`), and field staff's QC-rejected report (was `SubmitForApprovalRoute`; the summary now shows the red "Rejected on" note and the reviewer notes). No new-UI code opens an old page. Rectification sites: wrench left of the name on cards; rectification notice blue. Document steps: upload instructions above the card. Next: X1.
- 2026-12-17: X1 built: old pages, routes, old widgets and the DIGIT theme removed; app routes only to the new UI. analyze: no errors; tests: 309 pass (3 failures that also fail before X1: template counter test, a network-dependent offline test, missing docs/localization JSON); field_ui 31 pass; debug APK builds. Next: full pass on a phone.
- 2026-12-17: English fallback removed: `context.ui` and the Privacy/Terms pages show only the server's message (a missing key shows as the key), as the old UI does. `python3 tool/new_ui_keys.py` now also writes `new_ui_localization.postman_collection.json` (321 NEW_UI_ keys + 3 old keys missing on dev).
- 2026-12-17: field_ui `FieldTabs`: a strip wider than the screen now scrolls by itself to centre the selected tab (on tap, on swiping the list, and when a list opens on a later tab). Test: `packages/field_ui/test/tabs_scroll_test.dart`.
- 2026-12-21: A4 AMC aligned to the final prototype (see A4). Criteria keys fixed to the server's names (`scheduledDateFrom/To`; `scheduledFrom` was ignored). analyze: no errors; tests 326 pass (same 3 old failures); field_ui 33 pass.
