# Dummy backend (new UI)

Calls the new UI needs before the backend has them. All sit behind
`kNewUiDummyBackend` and carry a `// DUMMY-BACKEND:` comment.
When the real API arrives: replace the call, delete its row here, and when the
table is empty remove the flag.

No dummy backend is left. `kNewUiDummyBackend` was removed on 21 Dec 2026; add it back in `lib/features/new_ui_flags.dart` if a new screen ever needs a call the backend does not have yet.

Moved to the real API (21 Dec 2026, field-planner-activity on `rectification_dev`, not yet in develop):
- Project / District / Block filters go to activities/_search as `projectIds` / `boundaryCodes`.
- The Date filter (last 7 / 30 days / 3 months) goes as `assignedFrom`: when the installation was assigned (the activity facility's `created_time`, added by the backend on 22 Dec 2026). It works on every tab.
- The filter choices come from `activities/_filter-options` (falls back to the loaded cards if it can't be reached).
