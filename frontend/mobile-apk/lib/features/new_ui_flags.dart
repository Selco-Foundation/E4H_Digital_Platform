/// True while the backend APIs the new UI needs are missing. Every fake is
/// marked `// DUMMY-BACKEND:` and listed in NEW_UI_DUMMY_BACKEND.md.
/// Override with --dart-define=NEW_UI_DUMMY_BACKEND=false.
const kNewUiDummyBackend = bool.fromEnvironment('NEW_UI_DUMMY_BACKEND', defaultValue: true);

/// The final submit sends the manufacturer invoice: the file as a
/// `MANUFACTURER_INVOICE` workflow document and the number as the request's
/// top-level `invoiceNumber` (confirmed by the backend).
/// Turn off with --dart-define=NEW_UI_SEND_INVOICE=false.
const kSendInvoiceToBackend = bool.fromEnvironment('NEW_UI_SEND_INVOICE', defaultValue: true);

/// Project filters (Installations filter sheet, Download Reports "Select
/// Project"). Hidden for now: the business is reworking the project /
/// installation plan names before vendors see them (16 Dec 2026). The code
/// stays; turn back on here or with --dart-define=NEW_UI_PROJECT_FILTER=true.
const kShowProjectFilter = bool.fromEnvironment('NEW_UI_PROJECT_FILTER', defaultValue: false);
