/// True while the backend APIs the new UI needs are missing. Every fake is
/// marked `// DUMMY-BACKEND:` and listed in NEW_UI_DUMMY_BACKEND.md.
/// Override with --dart-define=NEW_UI_DUMMY_BACKEND=false.
const kNewUiDummyBackend = bool.fromEnvironment('NEW_UI_DUMMY_BACKEND', defaultValue: true);

/// The final submit sends the manufacturer invoice: the file as a
/// `MANUFACTURER_INVOICE` workflow document and the number as the request's
/// top-level `invoiceNumber` (confirmed by the backend).
/// Turn off with --dart-define=NEW_UI_SEND_INVOICE=false.
const kSendInvoiceToBackend = bool.fromEnvironment('NEW_UI_SEND_INVOICE', defaultValue: true);
