---
name: new-screen
description: Build one screen or flow of the E4H mobile-ui app (route, bloc, page, repository calls, tests) from the design prototype and the old app's behaviour. Use when asked to build, add or port a screen, page, list, form or part from MOBILE_UI_PLAN.md.
---

# Build a screen

Work on one screen or flow at a time. If the ask is unclear, use `grill-me` first.

## Sources
1. **Design**: the screen in `Saura_eMitra/E4H-Design/E4H/E4H-Prototype.html`
   (layout, copy text, states) and `E4H-Design-System/` (tokens, components).
2. **Behaviour**: the old page in `../../mobile/lib/pages/` and the bloc and
   repository it uses. Read only those files. Take from them: API calls,
   request bodies, validation and status rules, offline behaviour.
3. **UI parts**: `packages/field_ui` components (catalogue in its README).
   Build a missing component there, not in the feature.

## Order
1. Model (`dart_mappable`) → `dart run build_runner build --delete-conflicting-outputs`.
2. Repository method (API through the dio client, local data through drift,
   writes through the sync queue). API missing → `kDummyBackend` +
   `DUMMY_BACKEND.md` row + backend question.
3. Bloc with sealed events/states (`.claude/rules/app-code.md`).
4. Page in `lib/features/<feature>/`, route in `AppRoutes` + `app_router.dart`.
5. Strings through the localization function; list new keys.
6. Tests: bloc test, repository test if there is mapping, widget test if the
   page has logic.
7. `flutter analyze` and the new tests.

## Finish with
- Files changed (one line each)
- New localization keys with English text
- Dummies added and backend questions
- What is left for the next screen
- Update the part's notes and Status line in `MOBILE_UI_PLAN.md`
