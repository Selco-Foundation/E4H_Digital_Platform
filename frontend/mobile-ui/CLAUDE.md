# E4H mobile-ui

Flutter field app for E4H (installations, AMC, assessment): a full rewrite of
the old app in `../../mobile`. The old app is the source of behaviour (which
APIs, which rules); nothing is copied from it as code.

- Plan and progress: `MOBILE_UI_PLAN.md`. At session start read its Status
  line and continue the next unticked part. Update the Status line at the end.
- Design source (outside the repo): `Saura_eMitra/E4H-Design/E4H/`
  (`E4H-Prototype.html`, `E4H-Design-System/`).
- API asks for the backend team: https://claude.ai/artifact/5hbGzTUfT4PqpWDu3GuZ3w

## Commands

Use the pinned SDK: `.fvm/flutter_sdk/bin/flutter` (the system `flutter` is too old).

```sh
.fvm/flutter_sdk/bin/flutter pub get
.fvm/flutter_sdk/bin/dart run build_runner build --delete-conflicting-outputs
.fvm/flutter_sdk/bin/flutter analyze
.fvm/flutter_sdk/bin/flutter test
(cd packages/field_ui && ../../.fvm/flutter_sdk/bin/flutter test)
.fvm/flutter_sdk/bin/flutter run --dart-define-from-file=env/dev.json
.fvm/flutter_sdk/bin/flutter build apk --release --dart-define-from-file=env/prod.json
```

## Layout

| Path | What |
| --- | --- |
| `lib/main.dart`, `lib/app.dart` | Start-up (crash reporting, bloc observer) and root widget. |
| `lib/core/config/env.dart` | Build-time settings from `env/<name>.json`. Add new keys to `env/example.json` too. |
| `lib/core/router/` | `go_router`; one path constant per screen in `AppRoutes`. |
| `lib/core/monitoring/` | Crashlytics (optional: off without Firebase config). |
| `lib/core/bloc/` | Bloc observer and shared bloc helpers. |
| `lib/data/` | API clients, drift database, repositories, sync queue (from M2). |
| `lib/features/<feature>/` | Pages, blocs and widgets of one feature. |
| `packages/field_ui/` | Design system: tokens, icons, fonts, components, screen templates. Pure UI: no bloc, API or app names. Its README is the component catalogue; read it instead of the source. |
| `lib/features/brand/` | Logos and app name passed to `field_ui` through `FieldBrandScope`. |
| `lib/features/catalogue/` | Debug-only screen showing every component (`/catalogue`). |

## Stack rules

- State: `flutter_bloc`. Events and states are `sealed` classes with `final`
  subclasses; no freezed.
- Models and JSON: `dart_mappable` (`@MappableClass()`), run build_runner after changes.
- No Riverpod, freezed, json_annotation, `flutter_localizations` package,
  pdfrx, flutter_image_compress, qr_flutter, or any DIGIT package.
- Add a package only if `MOBILE_UI_PLAN.md` lists it; ask before adding others.
- Tokens only in `flutter_secure_storage`; other local data in drift or
  `shared_preferences`.
- Every user-facing string goes through the localization function (from M5).
- An API that does not exist yet goes behind `kDummyBackend`, marked
  `DUMMY-BACKEND`, and gets a row in `DUMMY_BACKEND.md`.

## Never

- Read or print `env/*.json` (other than `example.json`), `google-services.json`,
  `GoogleService-Info.plist` or `android/key.properties`.
- Change `../../mobile` or `../../mobile-apk`.
- Commit or push unless asked.
