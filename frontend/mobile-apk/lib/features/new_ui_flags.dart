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

/// The "Invoice and Send" step (manufacturer invoice file and number, then
/// Send). Off: the final prototype (21 Dec 2026) has no invoice; the hub
/// sends with "Submit Report" and the step keeps only the old summary's
/// "Installation Completion Report" uploads (other documents).
/// Turn back on with --dart-define=NEW_UI_INVOICE_STEP=true.
const kNewUiInvoiceStep = bool.fromEnvironment('NEW_UI_INVOICE_STEP', defaultValue: false);

/// Downloading approved installation reports: Download on Approved cards,
/// Download at the top of the Approved tab (Download Reports page) and the
/// Help FAQ about it. Off: the old UI has no report download (21 Dec 2026).
/// The code, route and texts stay; turn back on here or with
/// --dart-define=NEW_UI_DOWNLOAD_REPORTS=true.
const kNewUiDownloadReports = bool.fromEnvironment('NEW_UI_DOWNLOAD_REPORTS', defaultValue: false);
