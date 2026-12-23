---
paths:
  - "lib/features/**/*.dart"
  - "packages/field_ui/**"
---

# New UI rules

- New screens use `package:field_ui/field_ui.dart` only. Never `digit_ui_components`, never raw Material widgets where a field_ui component exists.
- Colours, text, spacing, radius, shadows only from `FieldColors`, `FieldText`, `FieldSpace`, `FieldRadius`, `FieldSize`, `FieldShadows`. No hex or px literals in screens.
- Icons: `FieldIcon(FieldIcons.x)` for display, `FieldIconButton` for taps (44px hit box, needs a label).
- `packages/field_ui` is pure UI: no bloc, dio, repositories, isar, i18n keys, app or client names. Screens take plain data + callbacks + already-translated strings.
- Texts (`lib/features/i18n/*_text.dart`): a text the old UI already shows keeps what the old UI used — its localisation key (`UiText('CORE_COMMON_RETRY', 'English')`) or `UiText.direct('Same text')` when the old code wrote it directly. Only texts new to the design get a `NEW_UI_` key. Tab and status names follow the old UI, not the design's sample names.
- After adding or changing a `NEW_UI_` text, run `python3 tool/new_ui_keys.py` to refresh `NEW_UI_LOCALISATION.md`. Localisation is uploaded once at the end from that file, not per change.
- App adapters live in `lib/features/<feature>/`: read blocs/repos, translate strings (`context.translate(i18.x)`), build the field_ui screen.
- A backend call that does not exist yet goes behind a `kNewUiDummyBackend` flag in `lib/features/new_ui_flags.dart` (removed 21 Dec 2026 when nothing was faked; add it back), is marked `// DUMMY-BACKEND: <what is faked>` and is listed in `NEW_UI_DUMMY_BACKEND.md`.
- Before building a component, check `packages/field_ui/lib/field_ui.dart` exports; extend instead of duplicating.
- Read the design-system card for a component (`E4H-Design/E4H/E4H-Design-System/components/<Name>/README.md`) before building it.
- After each part: tick it in `NEW_UI_PLAN.md` and update its Status line.
