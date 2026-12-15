/// True while the backend APIs the new UI needs are missing. Every fake is
/// marked `// DUMMY-BACKEND:` and listed in NEW_UI_DUMMY_BACKEND.md.
/// Override with --dart-define=NEW_UI_DUMMY_BACKEND=false.
const kNewUiDummyBackend = bool.fromEnvironment('NEW_UI_DUMMY_BACKEND', defaultValue: true);

/// DUMMY-BACKEND: the backend has not confirmed how the invoice is sent. Until
/// then the invoice (file + number) is only kept on the phone. When on, the
/// final submit uploads the file as a `MANUFACTURER_INVOICE` document and sends
/// `workflow.additionalDetails.invoiceNumber`.
/// Turn on with --dart-define=NEW_UI_SEND_INVOICE=true.
const kSendInvoiceToBackend = bool.fromEnvironment('NEW_UI_SEND_INVOICE', defaultValue: false);
