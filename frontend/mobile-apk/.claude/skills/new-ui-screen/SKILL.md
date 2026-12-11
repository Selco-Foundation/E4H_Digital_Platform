---
name: new-ui-screen
description: Build a component or screen of the new UI in mobile-apk (field_ui package + lib/features adapter) from the HTML prototype and design system. Use when working on any part of NEW_UI_PLAN.md.
---

# Build a new-UI piece

1. Open `NEW_UI_PLAN.md`; work on the first unticked part only.
2. Get the prototype as readable code instead of reading the 3 MB HTML:
   `bash .claude/skills/new-ui-screen/extract_prototype.sh` → prints the path of
   `app.js` (screens + logic, images stripped). Grep it; don't read it whole:
   - screens: `grep -n "SCREENS\.<name>" app.js` (login, home, installs, bookmarked, help, download, downloaded, hub, s_bat/s_inv/s_pan (unitPage), s_bom, s_sys, s_pho, s_send, sending, sent, notsent, privacy, terms)
   - overlays/sheets: `grep -n "o.type==='<name>'\|OVL\.<name>" app.js` (menu, logout, sort, filter, cal, time, lang, video, attention, addph, scan, camera)
   - step data: `STEPS`, `unitDefs`, `SYSG`, `BOMS`, `PHOTOS`, `REJ`; statuses: `STAT`, `instRows`, `amcRows`, `ITABS`.
   - CSS for a class: `grep -n "\.<class>{" proto.html` in the same folder.
3. Component specs: `E4H-Design/E4H/E4H-Design-System/components/<Name>/README.md` (short). Tokens are already in `packages/field_ui/lib/src/foundation/`.
4. Write the widget in `packages/field_ui/lib/src/components/<snake_name>.dart` (or `src/screens/`), export it from `lib/field_ui.dart`.
   - Constructor takes display strings already translated, plain values, and `VoidCallback`/`ValueChanged` callbacks.
   - States from the design: enabled, pressed, disabled, loading, error.
5. Add a widget test in `packages/field_ui/test/` for anything with logic (counts, enabled rules).
6. The app page in `lib/features/<feature>/<name>_page.dart` (`@RoutePage(name: 'FieldXRoute')`) maps blocs to the screen. Texts: add `UiText('NEW_UI_...', 'English from prototype')` to a `lib/features/i18n/*_text.dart` file and use `context.ui(...)`: it falls back to the English while the server lacks the key. Those files are the key list for the localisation upload.
   - New route: register it in `lib/router/app_router.dart` + `routes.dart`, add its name to `_newUiRoutes` in `lib/pages/authenticated.dart` (hides the old navbar/drawer), then `.fvm/flutter_sdk/bin/dart run build_runner build --delete-conflicting-outputs` (~1 min).
   - Until a later part exists, link to the old page (and say so in a comment) or call `showComingSoon(context)` from `lib/features/shell/side_menu.dart`.
7. Check: `cd packages/field_ui && ../../.fvm/flutter_sdk/bin/flutter analyze && ../../.fvm/flutter_sdk/bin/flutter test`; app: `.fvm/flutter_sdk/bin/flutter analyze lib/features` (the rest of `lib` has old warnings) and `.fvm/flutter_sdk/bin/flutter build bundle` to prove it compiles. Copied design files can be read-only: `chmod u+w` them or the bundle copy fails.
8. Tick the part in `NEW_UI_PLAN.md`, update Status.

- Existing field_ui widgets and their params: `packages/field_ui/README.md` (catalogue). Update it when adding one.

## Copy text

Use the prototype's English text exactly; it matches the design.

## Status words (prototype → workflow)

| Card chip | Field staff statuses |
| --- | --- |
| New / In progress / Waiting to sync | `ASSIGNED_TO_FIELD_STAFF` (+ local draft / unsent state) |
| Pending approval | `SUBMITTED_BY_FIELD_STAFF`, `PENDING_APPROVAL_FLAGGED_FOR_QC`, `SUBMITTED_BY_SUPERVISOR` |
| Approved | `APPROVED_BY_SUPERVISOR`, `APPROVED_BY_QC_SPOC` |
| Rejected | `REJECTED_BY_FIELD_SUPERVISOR`, `REJECTED_BY_QC_SPOC` |
