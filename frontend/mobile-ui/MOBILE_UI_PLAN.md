# Mobile UI rewrite – work plan

`frontend/mobile-ui` is the new E4H field-staff app: a full rewrite in Flutter
with its own data layer, offline queue and UI. It replaces `mobile` (old app)
and `mobile-apk` (new UI on the old data layer). Nothing is copied from `mobile`
except behaviour; the design system is ported from `mobile-apk/packages/field_ui`.

Design source (outside the repo): `Saura_eMitra/E4H-Design/E4H/`
- `E4H-Prototype.html`: every screen, flow and copy text.
- `E4H-Design-System/`: tokens, component guidelines, icons, logos.

Behaviour source: the old app `mobile/` (49 pages, 41 blocs, 29 Isar
collections, 23 repositories). Each part lists the old pages it replaces so
nothing is missed.

## Decisions

| Topic | Decision |
| --- | --- |
| Flutter | 3.29.3 via FVM (`.fvmrc`), same as `mobile`. |
| State | `flutter_bloc`. Events and states are Dart 3 `sealed` classes (no freezed). |
| Models / JSON | `dart_mappable`. |
| Navigation | `go_router` with auth and role guards. |
| Network | `dio` with auth, RequestInfo and error interceptors. |
| Local data | `drift` + `drift_flutter`. Tokens only in `flutter_secure_storage`; small flags in `shared_preferences`. |
| Offline sync | Own outbox queue in drift, run by `workmanager` and on reconnect (`connectivity_plus` + `internet_connection_checker_plus`). Files via `background_downloader`. |
| Forms | `reactive_forms`. MDMS forms (BOM, System Parameters, Specification, AMC, Assessment) use our own renderer that reads the same MDMS schemas. |
| UI | Design system package `packages/field_ui` (ported from `mobile-apk`), `lucide_icons_flutter`, `skeletonizer`, `lottie`, `flutter_svg`. shadcn_ui skipped for now. |
| Localization | Existing localization function (strings from the localization service, cached). SDK `GlobalMaterialLocalizations` delegates stay for Material widgets. |
| Media | `image_picker` (camera, with `imageQuality`/`maxWidth` for size), `mobile_scanner` (serials), `flutter_pdfview`, `video_player`, `open_filex`, `cached_network_image`. |
| Device | `geolocator`, `permission_handler`, `flutter_local_notifications`, `package_info_plus`. |
| Monitoring | Firebase core, analytics, crashlytics. |
| Environments | `--dart-define-from-file=env/<env>.json` (dev, uat, prod). |
| Not used | Riverpod, freezed, json_annotation, flutter_localizations package, pdfrx, flutter_image_compress, qr_flutter, any DIGIT package. |
| APIs not built yet | Behind `kDummyBackend`, each dummy marked `DUMMY-BACKEND` and listed in `DUMMY_BACKEND.md`. |

## Open decisions

None right now.

Decided 2026-12-10:
- App ID stays `org.e4h.asset` (the new app replaces the old one on update).
- Code goes on the `mobile-new-ui` branch; `mobile-apk` is stopped and kept on the `poc-mobile-ui` branch.
- This plan covers development only.
- shadcn_ui skipped for now; `field_ui` is the component kit.
- Assessment (M15) on hold: not built until the user says so.

## Parts

Tick a part when it is merged. Each part leaves the app building and running.

Estimates come from the P0–P5 build in `mobile-apk` (8,274 lines in about 7
hours). **Build** is Claude writing the code. **Test** is your time on a device,
review and fixes. Data and sync parts are counted at half the UI pace.

### Foundation

- [x] **M0 Project setup** (~800 lines · build 1 h · test 0.5 d)
  - Flutter 3.29.3 pinned (`.fvmrc`), project `e4h_mobile`, app name "E4H Field Assist".
  - Android/iOS id `org.e4h.asset`, same as the old app (decided: kept). Same SDK levels as the old app: min 24, target/compile 36. Kotlin Gradle plugin 2.1.0 (new Firebase needs it). Version `3.0.0+100` so it is above the old app's build numbers.
  - Env: `env/example.json` in git; `env/dev|uat|prod.json` local only. Same keys as the old `.env`, plus `DUMMY_BACKEND` (on in dev/uat, off otherwise). Read through `lib/core/config/env.dart`. VS Code launch configs for each env.
  - Firebase and Crashlytics turn on only when `google-services.json` / `GoogleService-Info.plist` are present; the app builds and runs without them. Release signing from `android/key.properties`, debug key if missing.
  - `go_router` with a temporary start page that shows the env in use, bloc observer, stricter lints, one smoke test.
  - CLAUDE.md, `.claude/settings.json` (format hook, secret files blocked), rule `app-code.md`, skills `new-screen`, `grill-me`, `github`. `DUMMY_BACKEND.md`.
  - Not done: app icon and splash (M5, with the design's assets). CI build: the `frontend` Jenkinsfile builds the web app only; mobile CI to be agreed with whoever owns Jenkins.
- [x] **M1 Design system port** (~6,000 lines, 5,500 reused · build 1 h · test 0.5 d)
  - `packages/field_ui` copied from the `poc-mobile-ui` branch: tokens, fonts (Poppins, Noto Sans Kannada), 64 icons, about 35 components, screen templates (splash, login, home, list) and their 12 tests. Brought up to this app's lint rules (trailing commas, braces); no behaviour changes.
  - Icons: the design system's own SVGs stay (Lucide shapes redrawn with the design's stroke weight; the icon font would look different). `lucide_icons_flutter` is the fallback for icons the design lacks: `FieldIcon.lucide(LucideIcons.x)`; `LucideIcons` is re-exported by `field_ui`.
  - New: `FieldSkeleton` (shimmer placeholder over the real layout, `skeletonizer`). 2 new package tests.
  - App: `buildFieldTheme()` and `FieldBrandScope` (logos in `assets/images/brand/`, `lib/features/brand/app_brand.dart`) around the router.
  - Debug-only catalogue screen at `/catalogue` (`lib/features/catalogue/`), opened from the start page; app test scrolls through it.
  - Telugu/Tamil fonts still waiting for their files (unchanged from the POC).
- [ ] **M2 Core services** (~1,500 lines · build 2 h · test 0.5 d)
  - dio client: base URL from env, RequestInfo, auth token, 401 → logout, error mapping to user messages.
  - Secure token storage, preferences, connectivity + real internet check.
  - Logger, crashlytics error hooks, analytics wrapper.
  - Base bloc helpers (sealed states: initial / loading / loaded / error).
- [ ] **M3 Local database** (~3,000 lines · build 3 h · test 1 d)
  - drift schema replacing the 29 Isar collections: facilities and workflows, assets, asset counts, asset details, BOM values, images, media uploads, handover document, warranty card, completion certificate, specification, prefilled drafts, sync records, operation checkpoints, AMC visits and docs, assessment drafts and queue, bookmarks.
  - DAOs, schema version + migrations, unit tests per table.
- [ ] **M4 Offline sync engine** (~3,500 lines · build 4 h · test 3 d)
  - Outbox table: one row per pending call (type, payload, files, depends-on, attempts, last error).
  - Runner: ordered by dependency (asset → BOM → photos/files → submit), retry with backoff, stops on auth errors.
  - Triggers: app start, reconnect, manual "Send now", `workmanager` periodic job (survives app kill).
  - File uploads to filestore with progress; resume after kill.
  - Progress stream for the UI, local notification when done or failed.
  - Replaces `background_service.dart`, `cache_sync_record`, `operation_progress_repo`.
  - Test on device: airplane mode, kill app mid-upload, slow network, 50+ queued items.

### Checkpoint 1 — end of M5

Log in, load data, change one thing offline, see it reach the server after
reconnect. If the sync design needs changing, change it here.

- [ ] **M5 Auth + app start** (~2,500 lines · build 2 h · test 1 d)
  - Splash, login, forgot password, OTP, set new password, privacy consent on first login.
  - App init: MDMS masters, localization strings, user and roles, cached for offline start.
  - Role/user-type selection, `go_router` guards per role.
  - Language switch, logout (warns about unsent items).
  - Replaces: welcome, login, forgot_password, enter_otp, setup_new_password, role_selection, unauthenticated, authenticated.

### Installation flow

- [ ] **M6 Home + shell** (~1,200 lines · build 1 h · test 0.5 d)
  - Role-aware home with counts, due cards, resume card, side menu, bottom nav, unsent prompt.
  - Replaces: home.
- [ ] **M7 Installations list** (~2,000 lines · build 2 h · test 1 d)
  - Tabs, server search (facility name) with offline fallback, sort, filter sheet, bookmarks, empty states.
  - Download one / all for offline work (bulk is a dummy until the API exists).
  - Replaces: select_health_facility, draft, the facility parts of inbox.
- [ ] **M8 Report hub + unit steps** (~3,000 lines · build 3 h · test 1.5 d)
  - Hub with step rows and status; asset count; Batteries / Inverter / Panels pages; add new asset.
  - Serial scan (`mobile_scanner`), unit photo, location capture.
  - Replaces: installation_report_home, select_asset_type, asset_count, asset_type_detail, add_new_asset, asset_summary, overall_asset_summary.
- [ ] **M9 MDMS form renderer** (~3,000 lines · build 3 h · test 1.5 d)
  - Renders `common-masters.BOMFormSchema` / `SolutionDesignTypeBOMForms` and other MDMS forms with `reactive_forms`: text, number, dropdown, date, time, hidden fields, validations, sections.
  - BOM: read `activity/v1/bom/_search`, defaults from `additionalDetails.bom`, save `bom/_create` / `_update` through the queue; show saved values in every field (fixes the empty Make in rejected reports).
  - System Parameters, Specification.
  - Test every BOM form in dev before AMC (M14) reuses the renderer.
  - Replaces: dynamic_form, specification.
- [ ] **M10 Photos + documents** (~2,500 lines · build 2 h · test 1 d)
  - Photo groups from MDMS, camera flow, retake, size limits.
  - Documents step: warranty card, handover document, completion certificate.
  - Image viewer, PDF viewer, video player, open file.
  - Replaces: installation_images, media_upload, warranty_card, asset_handover_document, installation_completion_certificate, image_viewer, pdf_viewer, video_player.
- [ ] **M11 Invoice, send + results** (~2,000 lines · build 2 h · test 1 d)
  - Invoice upload + number, completion code (online only; dummy until API N1), submit eligibility check.
  - Sending progress, sent, not sent, submit later, waiting to sync.
  - Replaces: submit_for_approval, sync_loading, data_save_success, submitted_save_success.
- [ ] **M12 Rejected + fixes** (~1,500 lines · build 1.5 h · test 1 d)
  - Rejection banner, reviewer notes, Needs fix steps, resubmit.
  - Field-level flags (dummy until API C2/C3).
  - Replaces: asset_rejection flow, send_back display.

### Checkpoint 2 — end of M12

A field user can do a full installation report offline and send it.

### Other roles and modules

- [ ] **M13 Supervisor** (~2,500 lines · build 2.5 h · test 1.5 d)
  - For review list, read-only report view, Edit / Approve / Send back, field flagging with notes, Specification step, documents required on submit.
  - Replaces: inbox, inbox_asset_summary, send_back.
- [ ] **M14 AMC** (~4,000 lines · build 4 h · test 2 d)
  - AMC home counts, inbox, select facility, scheduled visits, OTP, visit form (M9 renderer), media upload, drafts, rejection reasons, failed-visit retry through the queue.
  - Replaces: amc_home, amc_inbox, amc_select_facility, amc_report_home, amc_otp, amc_dynamic_form, amc_media_upload, amc_draft, amc_rejection_reasons.
- [ ] **M15 Assessment** (on hold) (~2,500 lines · build 2.5 h · test 1 d)
  - Home, select facility, work home, form (M9 renderer), drafts, queue, bookmarks, success.
  - Replaces: assessment_home, assessment_select_facility, assessment_work_home, assessment_dynamic_form, assessment_draft, assessment_submission_success.
- [ ] **M16 Help, legal + app extras** (~1,000 lines · build 1 h · test 0.5 d)
  - Help, Privacy, Terms, app version and update prompt, analytics events on key steps.

### Release

- [ ] **M17 Hardening + switch-over** (~1,500 lines · build 2 h · test 3 d)
  - Unit tests for repositories and queue, widget tests for key screens, one integration test of the full offline report.
  - Low-end device check (memory, image sizes, list scrolling), release signing, shrinking, crashlytics on release.
  - Moving users: last old-app update asks users to send all pending items before updating (if same package name).
  - Signed release build.

## Totals

| | Lines | Build (Claude) | Test (you) |
| --- | --- | --- | --- |
| M0–M5 foundation | ~17,300 (5,500 reused) | ~13 h | ~6.5 d |
| M6–M12 installation | ~15,200 | ~14.5 h | ~7.5 d |
| M13–M16 roles + modules | ~10,000 | ~10 h | ~5 d |
| M17 release | ~1,500 | ~2 h | ~3 d |
| **Total** | **~44,000 (~38,500 new)** | **~40 h (5–6 working days)** | **~22 working days** |

Building and testing overlap (Claude builds the next part while you test the
last), so the calendar is set by testing: **about 6 weeks to a release-ready
app**, leaving out Assessment (on hold; about 1 more test day if added).

What makes it longer:
- Sync design changes after Checkpoint 1 (each week later costs more).
- Backend items not ready by M11–M12 (N1 completion code, C2/C3 field flags,
  bulk download, list filters). The app still works on dummies, but the
  release needs them. Asks: https://claude.ai/artifact/5hbGzTUfT4PqpWDu3GuZ3w
- Old rules that only show up while porting and need a backend answer.
- Less than full days of device testing.

## Status

Update this line at the end of each session.

- 2026-12-10: M0 and M1 done (debug APK builds, analyze clean, 2 app + 14 field_ui tests pass). Next: M2 core services. shadcn_ui skipped, Assessment on hold.
