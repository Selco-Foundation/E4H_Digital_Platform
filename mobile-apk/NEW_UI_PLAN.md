# New UI – work plan

`mobile-apk` is the field-staff app with the new UI. It started as a full copy of
`mobile` (branch `mobile-new-ui`, from `mobile` at `9240388bf`). `mobile` stays
untouched.

Design source (outside the repo): `Saura_eMitra/E4H-Design/E4H/`
- `E4H-Prototype.html`: every screen, flow and copy text.
- `E4H-Design-System/`: tokens, component guidelines, icons, logos.

## Decisions

| Topic | Decision |
| --- | --- |
| Shared UI | Local package `packages/field_ui`: tokens, components, screen templates. Pure UI: no bloc, no API, no app or client names. |
| App wiring | `lib/features/<feature>/`: a page per screen that maps blocs/repositories to the `field_ui` screen (data in, callbacks out). |
| Data layer | Reused as is from `mobile` (repositories, models, blocs, offline sync, background service). |
| Brand | Logos and app name come from the app through `FieldBrandScope` (`assets/images/brand/`). |
| MDMS forms (BOM, System Parameters) | Own renderer in `field_ui` that reads the same MDMS schema. `digit_forms_engine` is not used by new screens. |
| Fonts | Bundled TTFs in `packages/field_ui/assets/fonts/`: Poppins (covers Hindi) + Noto Sans Kannada. Telugu/Tamil are commented out in the package pubspec until their files are added. |
| Theme | The old DIGIT theme stays global until P15 so old pages keep working; new screens style themselves from field_ui. `FieldBrandScope` wraps the app in `main.dart`. |
| APIs not built yet | Behind `kNewUiDummyBackend` with each dummy marked `DUMMY-BACKEND`, listed in `NEW_UI_DUMMY_BACKEND.md`. |
| Roles | Field staff and supervisor both use the new UI. Supervisor screens are not in the design: build them from existing components and patterns; swap in a real design if one comes. |
| Completion code | Online only. |
| Warranty card, handover document, completion certificate | Stay in the report (left out of the design for space). |

## Parts

Tick a part when it is merged into `mobile-new-ui`. Each part should leave the
app building.

- [x] **P0 Setup**: branch, copy, `field_ui` package, tokens, icons, theme, plan, skill.
- [x] **P1 Fonts + brand in app**: font files, `FieldBrandScope` (`lib/features/brand/app_brand.dart`).
- [x] **P2 Core components**: Button, IconButton, Input, SearchBar, Dropdown, Checkbox, Radio, Switch, Chip, Tag, Toast, Alert, Notice, Modal, BottomSheet, ProgressBar/Stepper, EmptyState, ResultState, StatusSteps. Catalogue in `packages/field_ui/README.md`.
- [x] **P3 Navigation + layout components**: AppHeader, BottomNav, SideNav, PageTitle, SectionHeading, Tabs, Card, SectionCard, LanguageMenu, DatePicker, TimePicker.
- [x] **P4 Shell screens**: splash, login, home (role aware), side menu, logout, language switch.
  - Routes: `FieldSplashRoute` (start), `FieldLoginRoute`, `FieldHomeRoute` (home after login). Old Welcome/Login/Home/RoleSelection stay registered but unused.
  - Home rows, due cards and bottom nav open the old Installation report / AMC home until P5 / P14. AMC numbers show a dash until P14. Resume card waits for P6. Help shows "Coming soon" until P12.
  - Kept from the old app: privacy consent on first login, Forgot password, unsent-reports prompt on Home (old sync progress page until P10), Assessment (side menu item; assessment-only users go to the old assessment home).
- [x] **P5 Installations list**: tabs, search, sort, filter sheet, cards, bookmarks, empty states.
  - `lib/features/installations/`: `FieldInstallationsRoute(initialTab)` + `FieldBookmarkedRoute`. Home rows open the list on their tab; bottom nav shared via `lib/features/shell/bottom_nav.dart`.
  - Card actions still open the old report screens (`installation_actions.dart`) until P6 / P11 / P13. Download and Home "Projects" show "Coming soon" (P12 / later).
  - Search is server-side (end user name only). Filters, filter options and name/place sort are dummies on loaded pages (see NEW_UI_DUMMY_BACKEND.md).
- [ ] **P6 Report hub + unit steps**: hub with step rows, Batteries / Inverter / Panels pages, count stepper, serial scan, unit photo.
- [ ] **P7 MDMS form renderer**: Bill of Material, System Parameters, Specification (supervisor).
- [ ] **P8 Photos + documents**: photo groups from MDMS, camera flow, Documents step (warranty card, handover, completion certificate).
- [ ] **P9 Invoice and Send**: invoice upload + number, completion code (dummy until API), verify.
- [ ] **P10 Sending + results**: sending progress, sent, not sent, submit later, waiting to sync.
- [ ] **P11 Rejected + fixes**: rejection banner, Needs fix steps, reviewer notes, resubmit (field flags dummy until API).
- [ ] **P12 Download + Help + legal**: single and bulk download (bulk dummy), Help, Privacy, Terms.
- [ ] **P13 Supervisor**: For review list (extra tab), review = read-only report view + Edit / Approve / Send back bar, field flagging (pick a field from the report view, note in a BottomSheet, summary list + overall reason), Specification step (unit-page pattern), documents required on submit. Adapted from existing components.
- [ ] **P14 AMC**: AMC home counts, list and visit report in the new UI.
- [ ] **P15 Switch-over**: new router as default, remove unused old pages, tests.

## Status

Update this line at the end of each session.

- 2026-12-10: P0–P5 done. Next: P6 report hub + unit steps. Telugu/Tamil fonts on hold (user decision).
