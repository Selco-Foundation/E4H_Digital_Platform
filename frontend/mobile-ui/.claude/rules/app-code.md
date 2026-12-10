---
paths:
  - "lib/**/*.dart"
  - "test/**/*.dart"
---

# App code rules

- Bloc events and states: one `sealed` base class per bloc, `final class`
  subclasses, `const` constructors, `==`/`hashCode` only where a test needs it
  (or extend a `dart_mappable` class). Switch over states with exhaustive
  `switch` expressions, not `is` chains.
- One bloc per screen or flow, in `lib/features/<feature>/bloc/`. Blocs talk to
  repositories, never to dio or drift directly.
- Pages take their bloc or repository as an optional constructor parameter so
  widget tests can pass fakes (use `mocktail`).
- Routes: add the path to `AppRoutes` and the `GoRoute` in
  `lib/core/router/app_router.dart`; navigate with `context.go` / `context.push`
  and the constant, never a string literal.
- Errors: catch at the repository edge and turn them into typed failures; show
  a translated message, never raw exception text. Report unexpected ones with
  `CrashReporting.record`.
- Old behaviour: when porting a screen, read the matching old page/bloc/repo in
  `../../mobile/lib/` for rules and API calls only. Note anything surprising in
  the part's notes in `MOBILE_UI_PLAN.md`.
- Tests: a bloc test for each bloc (`bloc_test`), repository tests for mapping
  and offline paths, widget tests for screens with logic.
