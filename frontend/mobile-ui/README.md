# E4H Field Assist (mobile-ui)

Flutter app for E4H field staff and supervisors: installation reports, AMC
visits and assessments, built to work offline. Work plan and progress:
[MOBILE_UI_PLAN.md](MOBILE_UI_PLAN.md).

## Setup

1. Install [FVM](https://fvm.app) and run `fvm install` here (Flutter 3.29.3,
   pinned in `.fvmrc`). Use `.fvm/flutter_sdk/bin/flutter` or `fvm flutter`.
2. Copy `env/example.json` to `env/dev.json` (and `uat.json`, `prod.json`)
   and fill in the values. These files are not in git.
3. Optional: put `google-services.json` in `android/app/` (and
   `GoogleService-Info.plist` in `ios/Runner/`) to turn on Crashlytics. Without
   them the app runs with crash reporting off.
4. Release signing: `android/key.properties` (same format as the old app).
   Without it, release builds use the debug key.

## Run

```sh
fvm flutter pub get
fvm flutter run --dart-define-from-file=env/dev.json
```

VS Code: pick `dev`, `uat` or `prod (release)` in Run and Debug.

## Checks

```sh
fvm flutter analyze
fvm flutter test
```
