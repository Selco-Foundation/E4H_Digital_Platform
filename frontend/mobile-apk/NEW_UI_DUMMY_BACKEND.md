# Dummy backend (new UI)

Calls the new UI needs before the backend has them. All sit behind
`kNewUiDummyBackend` and carry a `// DUMMY-BACKEND:` comment.
When the real API arrives: replace the call, delete its row here, and when the
table is empty remove the flag.

| Where | What is faked | Real API (backend doc id) |
| --- | --- | --- |
| `lib/features/installations/installations_data.dart` `visible()` | Project / District / Block / Date filters, run only on pages already loaded | filter params on activities/_search (backend doc) |
| `lib/features/installations/installations_data.dart` `visible()` | Sort by name and by place, on loaded pages (server sorts by last change only) | sort param on activities/_search (backend doc) |
| `lib/features/installations/installations_data.dart` `optionValues()` | Filter option lists built from loaded records | filter-options API (backend doc) |
| `lib/features/new_ui_flags.dart` `kSendInvoiceToBackend` (off), used in `background_service.dart` `_invoicePayload` | Invoice file + number are kept on the phone only; the submit does not send them | backend to confirm: `MANUFACTURER_INVOICE` document and `workflow.additionalDetails.invoiceNumber` on `workflow/update`; then build with `--dart-define=NEW_UI_SEND_INVOICE=true` (or flip the default) |
