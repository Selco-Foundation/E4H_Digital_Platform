/// True while the backend APIs the new UI needs are missing. Every fake is
/// marked `// DUMMY-BACKEND:` and listed in NEW_UI_DUMMY_BACKEND.md.
/// Override with --dart-define=NEW_UI_DUMMY_BACKEND=false.
const kNewUiDummyBackend = bool.fromEnvironment('NEW_UI_DUMMY_BACKEND', defaultValue: true);
