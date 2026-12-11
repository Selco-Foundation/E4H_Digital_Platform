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
  - Waiting on answers: the real CRM toll-free number (`kHelpTollFreeNumber` in `help_page.dart`; the design's number is a sample, so the card says "will be added soon"); walkthrough video files (card says "coming soon"). Privacy / Terms show the server policy pages (same URLs as the old app) inside the new frame, not the design's sample text.
- **Checkpoint**: every role goes splash → login → home; forgot password end to end; logout; language switch.

### Installation – field staff

- [ ] **I1 Report hub + unit steps** (build 3 h · test 1 d)
  - Hub with step rows and status; Batteries / Inverter / Panels pages; unit count stepper; serial scan; unit photo; add new unit. Resume card on Home.
  - Replaces: installation report home, select asset type, asset count, asset type detail, add new asset, asset summary, overall asset summary.
- [ ] **I2 MDMS form renderer** (build 3 h · test 1 d)
  - Renderer for the MDMS form schemas (text, number, dropdown, date, time, hidden fields, sections, checks). Bill of Material and System Parameters on it. Every saved value shows (including Make in rejected reports).
  - Replaces: dynamic form. Checked against every BOM form in dev, since AMC and Assessment reuse it.
- [ ] **I3 Photos + documents** (build 2 h · test 0.5 d)
  - Photo groups from MDMS, camera flow, retake; Documents step: warranty card, handover document, completion certificate; image and PDF viewers.
  - Replaces: installation images, media upload, warranty card, asset handover document, installation completion certificate.
- [ ] **I4 Invoice + Send** (build 1.5 h · test 0.25 d)
  - Invoice upload + number; completion code (dummy until the backend API); check everything required is filled before Send.
  - Replaces: submit for approval.
- [ ] **I5 Sending + results** (build 1.5 h · test 0.5 d)
  - Sending progress, sent, not sent (reason + retry), submit later, waiting for network. Unsent prompt on Home uses it.
  - Replaces: sync loading, data save success, submitted save success.
- [ ] **I6 Rejected + fixes** (not in the design) (build 1.5 h · test 0.5 d)
  - Rejection banner, reviewer notes, Needs fix steps, resubmit. Field-level flags are a dummy until the backend API.
- [ ] **I7 Download** (build 1 h · test 0.25 d)
  - Download one installation for offline work (as designed); bulk download is a dummy until the backend API.

### Installation – supervisor (not in the design)

- [ ] **I8 Review** (build 3 h · test 1 d)
  - For review tab in the installations list; read-only report view with Edit / Approve / Send back; field flagging (pick a field, note in a sheet, summary + overall reason); Specification step (unit-page pattern, MDMS renderer); documents required on submit; pending approvals 10 at a time.
  - Replaces: inbox, inbox asset summary, specification, send back.

### AMC (not in the design beyond the home counts)

- [ ] **A1 AMC home + visits list** (build 1.5 h · test 0.5 d)
  - Real AMC counts on Home; AMC tab of the bottom nav; scheduled visits list with tabs and search; select facility.
  - Replaces: AMC home, AMC inbox, AMC select facility.
- [ ] **A2 AMC visit report** (build 3 h · test 0.75 d)
  - Report home, visit OTP (send, resend, verify), visit form on the I2 renderer, media upload (I3 pattern), drafts.
  - Replaces: AMC report home, AMC OTP, AMC dynamic form, AMC media upload, AMC draft.
- [ ] **A3 AMC send + rework** (build 1 h · test 0.25 d)
  - Send and results (I5 pattern), rejection reasons and rework, failed visits retried.
  - Replaces: AMC rejection reasons.

### Assessment (not in the design)

- [ ] **S1 Assessment home + facilities** (build 1.5 h · test 0.5 d)
  - Work home with remote (ENUMERATOR) and on-site (FIELD_POC) counts, select facility, bookmarks. Assessment-only users land here after login.
  - Replaces: assessment home, assessment work home, assessment select facility.
- [ ] **S2 Assessment form + send** (build 2 h · test 0.5 d)
  - Form on the I2 renderer, drafts, send queue, success.
  - Replaces: assessment dynamic form, assessment draft, assessment submission success.

### Switch-over

- [ ] **X1 Switch-over** (build 2 h · test 1 d)
  - New UI for every user and role; old pages, routes and the global DIGIT theme removed; tests for the new screens; full pass on a phone.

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
| R8 | leftovers | clean-up, tests, release build |

`frontend/mobile-ui` (rewrite started 10 Dec, M0–M1) is paused: its env setup,
lint rules and optional Firebase are reused in R1 and R8.

## Status

Update this line at the end of each session.

- 2026-12-11: Plan rewritten for phases (module order: Login, Installation, AMC, Assessment). P0–P5 done. Next: L1 login screen fixes.
- 2026-12-11: L1–L3 built (login fixes, forgot password, Help / Privacy / Terms). field_ui analyze + 14 tests pass; debug APK builds. Next: Login checkpoint on a phone, then I1.
