import 'ui_text.dart';

/// Texts of the installation report (hub and steps).
abstract final class ReportText {
  static const saved = UiText('NEW_UI_REPORT_SAVED', 'Saved on this phone as you type. Do the steps in any order.');
  static const stepsDone = UiText('NEW_UI_REPORT_STEPS_DONE', '{n} of {m} steps done');
  static const systemPlace = UiText('NEW_UI_REPORT_SYSTEM_PLACE', 'Solar system · {place}');

  // Step chips.
  static const done = UiText('NEW_UI_REPORT_STEP_DONE', 'Done');
  static const inProgress = UiText('NEW_UI_STATUS_IN_PROGRESS', 'In progress');
  static const notStarted = UiText('NEW_UI_REPORT_STEP_NOT_STARTED', 'Not started');
  static const locked = UiText('NEW_UI_REPORT_STEP_LOCKED', 'Locked');
  static const needsFix = UiText('NEW_UI_REPORT_STEP_NEEDS_FIX', 'Needs fix');

  /// Under the reviewer's "Installation Completion Report" checkbox while it
  /// can't be ticked yet.
  static const tickAfterSave = UiText(
    'NEW_UI_REJ_TICK_AFTER_SAVE',
    'Save a section marked Needs fix first, then tick this.',
  );

  // Unit steps (titles reuse the old ASSET_COUNT_* keys).
  static const batteries = UiText('ASSET_COUNT_BATTERIES', 'Batteries');
  static const inverters = UiText('ASSET_COUNT_INVERTERS', 'Inverter/ PCU');
  static const panels = UiText('ASSET_COUNT_PANELS', 'Solar Panels');
  static const batteryCount = UiText('NEW_UI_REPORT_BATTERY_COUNT', '{n} batteries');
  static const inverterCount = UiText('NEW_UI_REPORT_INVERTER_COUNT', '{n} units');
  static const panelCount = UiText('NEW_UI_REPORT_PANEL_COUNT', '{n} panels');
  static const loadingReport = UiText('NEW_UI_REPORT_LOADING', 'Loading the report…');
  static const invalidMobile = UiText('NEW_UI_FORM_INVALID_MOBILE', 'Enter a valid 10-digit mobile number');
  static const enterMobile = UiText('NEW_UI_FORM_ENTER_MOBILE', 'Enter 10-digit mobile number');
  static const enterNumber = UiText('NEW_UI_FORM_ENTER_NUMBER', 'Enter number');
  static const enterValue = UiText('NEW_UI_FORM_ENTER_VALUE', 'Enter value');
  static const batteryCountOne = UiText('NEW_UI_REPORT_BATTERY_COUNT_ONE', '1 battery');
  static const inverterCountOne = UiText('NEW_UI_REPORT_INVERTER_COUNT_ONE', '1 unit');
  static const panelCountOne = UiText('NEW_UI_REPORT_PANEL_COUNT_ONE', '1 panel');
  static const years = UiText('NEW_UI_REPORT_YEARS', '{n} years');
  static const yearOne = UiText('NEW_UI_REPORT_YEAR_ONE', '1 year');

  // MDMS form steps (titles come from the form config).
  static const checkList = UiText('NEW_UI_REPORT_CHECK_LIST', 'Check the list');
  static const fillReadings = UiText('NEW_UI_REPORT_FILL_READINGS', 'Readings, settings and tests');

  // Old summary button text, written directly in the old code.
  static const photos = UiText.direct('Installation Images');
  static const photosTitle = UiText('INSTALLATION_IMAGES_TITLE', 'Installation Images');
  static const photosSub = UiText('NEW_UI_REPORT_PHOTOS_SUB', 'Photos of the installation');

  // Documents stay in the report (old keys for the names).
  static const warrantyCard = UiText('BOM_BUTTON_WARRANTY_CARD', 'Warranty Card');
  static const handover = UiText('BOM_BUTTON_ASSET_HANDOVER_DOCUMENT', 'Asset Handover Document');
  static const certificate = UiText('BOM_BUTTON_INSTALLATION_COMPLETION_CERTIFICATE', 'Installation Completion Certificate');
  static const uploadDoc = UiText('NEW_UI_REPORT_UPLOAD_DOC', 'Photo or PDF');

  static const send = UiText('NEW_UI_REPORT_SEND', 'Send for approval');
  static const sendSub = UiText('NEW_UI_REPORT_SEND_SUB', 'Check the report and send it');
  static const rectification = UiText('COMMON_LABEL_RECTIFICATION', 'Rectification');

  // Unit pages (Batteries / Inverter / Panels). Old keys where the old pages had the text.
  static const batteryDetails = UiText('NEW_UI_UNIT_BATTERY_DETAILS', 'Battery Details');
  static const inverterDetails = UiText('NEW_UI_UNIT_INVERTER_DETAILS', 'Inverter / PCU Details');
  static const panelDetails = UiText('NEW_UI_UNIT_PANEL_DETAILS', 'Solar Panel Details');
  static const howManyBatteries = UiText('NEW_UI_UNIT_HOW_MANY_BATTERIES', 'How many batteries');
  static const howManyInverters = UiText('NEW_UI_UNIT_HOW_MANY_INVERTERS', 'How many inverter/ PCU units?');
  static const howManyPanels = UiText('NEW_UI_UNIT_HOW_MANY_PANELS', 'How many panels');
  static const batteryN = UiText('NEW_UI_UNIT_BATTERY_N', 'Battery {n}');
  static const inverterN = UiText('NEW_UI_UNIT_INVERTER_N', 'Inverter {n}');
  static const panelN = UiText('NEW_UI_UNIT_PANEL_N', 'Panel {n}');
  static const photoOfBattery = UiText('NEW_UI_UNIT_PHOTO_OF_BATTERY', 'Photo of battery');
  static const photoOfInverter = UiText('NEW_UI_UNIT_PHOTO_OF_INVERTER', 'Photo of inverter');
  static const photoOfPanel = UiText('NEW_UI_UNIT_PHOTO_OF_PANEL', 'Photo of panel');
  static const photosOfBatteries = UiText('NEW_UI_UNIT_PHOTOS_OF_BATTERIES', 'Photos of all batteries');
  static const photosOfInverters = UiText('NEW_UI_UNIT_PHOTOS_OF_INVERTERS', 'Photos of all inverters');
  static const photosOfPanels = UiText('NEW_UI_UNIT_PHOTOS_OF_PANELS', 'Photos of all panels');
  static const warranty = UiText('ASSET_SUMMARY_WARRANTY_DURATION', 'Warranty (years)');
  static const warrantyStart = UiText('ASSET_SUMMARY_WARRANTY_START_DATE', 'Warranty start date');
  static const make = UiText('ASSET_SUMMARY_BRAND', 'Make');
  static const capacity = UiText('CORE_COMMON_CAPACITY', 'Capacity');
  static const batteryType = UiText('ADD_NEW_ASSET_TYPE', 'Battery type');
  static const serialNumber = UiText('CORE_COMMON_SERIAL_NUMBER', 'Serial number');
  static const scan = UiText('ADD_NEW_ASSET_SCAN_SERIAL_NUMBER', 'Scan barcode');
  static const fillOrScan = UiText('NEW_UI_UNIT_FILL_OR_SCAN', 'Fill or scan');
  static const filledForYou = UiText('NEW_UI_UNIT_FILLED_FOR_YOU', 'Filled for you');
  static const select = UiText('NEW_UI_UNIT_SELECT', 'Select');
  static const completed = UiText('NEW_UI_UNIT_COMPLETED', 'Completed');
  static const saveNext = UiText('NEW_UI_UNIT_SAVE_NEXT', 'Save and next');
  /// Re-saving a step that was already done: back to the hub with this.
  static const pageSaved = UiText('NEW_UI_PAGE_SAVED', '{page} saved.');
  static const enterANumber = UiText('NEW_UI_FORM_ENTER_A_NUMBER', 'Enter a number');
  static const fewer = UiText('NEW_UI_UNIT_FEWER', 'Fewer');
  static const more = UiText('NEW_UI_UNIT_MORE', 'More');
  static const addPhoto = UiText('NEW_UI_UNIT_ADD_PHOTO', 'Add photo');
  static const removePhoto = UiText('NEW_UI_UNIT_REMOVE_PHOTO', 'Remove photo');
  static const photoAdded = UiText('NEW_UI_UNIT_PHOTO_ADDED', 'Added');
  static const takePhoto = UiText('NEW_UI_UNIT_TAKE_PHOTO', 'Take photo');
  static const takePhotoSub = UiText('NEW_UI_UNIT_TAKE_PHOTO_SUB', 'Use the phone camera');
  static const uploadPhoto = UiText('NEW_UI_UNIT_UPLOAD_PHOTO', 'Upload from phone');
  static const uploadPhotoSub = UiText('NEW_UI_UNIT_UPLOAD_PHOTO_SUB', 'Pick a photo from the gallery');
  static const saveFailed = UiText('NEW_UI_UNIT_SAVE_FAILED', "Couldn't save. Please try again.");
  static const noLocation = UiText('CORE_COMMON_COULD_NOT_FETCH_LOCATION', "Couldn't get the location. Turn on location and try again.");
  static const cameraPermission = UiText('ADD_NEW_ASSET_CAMERA_PERMISSION_REQUIRED', 'Camera permission is needed to take photos.');
  static const photoFailed = UiText('ADD_NEW_ASSET_COULD_NOT_PROCESS_IMAGE', "Couldn't use this photo. Please try again.");

  // Barcode scanner (design scan screen).
  static const scanTitle = UiText('NEW_UI_SCAN_TITLE', 'Scan the serial number');
  static const scanClose = UiText('NEW_UI_SCAN_CLOSE', 'Close scanner');
  static const scanHint = UiText('NEW_UI_SCAN_HINT', 'Hold steady over the barcode on the label');
  static const scanFound = UiText('NEW_UI_SCAN_FOUND', 'Barcode found');
  static const scanSearching = UiText('NEW_UI_SCAN_SEARCHING', 'Looking for a barcode…');
  static const scanAgain = UiText('NEW_UI_SCAN_AGAIN', 'Scan again');
  static const scanUse = UiText('NEW_UI_SCAN_USE', 'Use number');
  static const scanNoCamera = UiText(
    'NEW_UI_SCAN_NO_CAMERA',
    "Couldn't start the camera. Close this and type the serial number.",
  );
  static const scanManual = UiText('NEW_UI_SCAN_MANUAL', 'Type the number');
  static const enterSerial = UiText('ENTER_MANUAL_CODE', 'Enter serial number');
  static const cancel = UiText('NEW_UI_CANCEL', 'Cancel');

  // Optional videos of all units (old media upload step).
  static const videosOfBatteries = UiText('NEW_UI_UNIT_VIDEOS_OF_BATTERIES', 'Videos of all batteries');
  static const videosOfInverters = UiText('NEW_UI_UNIT_VIDEOS_OF_INVERTERS', 'Videos of all inverters');
  static const videosOfPanels = UiText('NEW_UI_UNIT_VIDEOS_OF_PANELS', 'Videos of all panels');
  static const optional = UiText('CORE_COMMON_OPTIONAL', '(Optional)');
  static const optionalChip = UiText('NEW_UI_OPTIONAL', 'Optional');
  static const addVideo = UiText('NEW_UI_UNIT_ADD_VIDEO', 'Add video');
  static const removeVideo = UiText('NEW_UI_UNIT_REMOVE_VIDEO', 'Remove video');
  static const recordVideo = UiText('NEW_UI_UNIT_RECORD_VIDEO', 'Record video');
  static const recordVideoSub = UiText('NEW_UI_UNIT_RECORD_VIDEO_SUB', 'Use the phone camera');
  static const uploadVideoSub = UiText('NEW_UI_UNIT_UPLOAD_VIDEO_SUB', 'Pick a video from the phone');
  static const videoFailed = UiText('NEW_UI_UNIT_VIDEO_FAILED', "Couldn't use this video. Please try again.");

  // MDMS forms (Bill of Material, System Parameters…).
  static const formMissing = UiText('CORE_COMMON_FORM_SCHEMA_MISSING', "This form isn't on the phone yet. Sync and try again.");
  static const toFill = UiText('NEW_UI_FORM_TO_FILL', '{n} to fill');
  static const pickDate = UiText('NEW_UI_PICK_DATE', 'Select date');
  static const pickTime = UiText('NEW_UI_PICK_TIME', 'Select time');
  static const pickSelect = UiText('NEW_UI_PICK_SELECT', 'Select');
  static const save = UiText('NEW_UI_FORM_SAVE', 'Save');

  // ---- Photos step (I3) ----
  static const photosOf = UiText('NEW_UI_PHOTOS_COUNT', '{done} of {total} photos');
  static const needsN = UiText('NEW_UI_PHOTOS_NEEDS', 'Needs {n}');
  static const next = UiText('NEW_UI_PHOTOS_NEXT', 'Next');
  static const photoOfMax = UiText('NEW_UI_PHOTOS_OF_MAX', 'Photo {n} of {total}');
  static const onlyNPhotos = UiText('NEW_UI_PHOTOS_ONLY_N', 'Only {n} photos needed. The first {n} were added.');
  static const replacePhoto = UiText('NEW_UI_PHOTOS_REPLACE', 'Replace photo');
  static const photoN = UiText('NEW_UI_PHOTOS_PHOTO_N', 'Photo {n}');
  static const photosMissing = UiText('INSTALLATION_IMAGES_NO_CONFIGURATION_FOUND', 'No photo list is set up for this system.');
  static const photosRectification = UiText('NEW_UI_PHOTOS_RECTIFICATION', 'Rectification site: photos are optional.');

  // ---- Document steps (I3) ----
  static const docFiles = UiText('NEW_UI_DOC_FILES', 'Photos or PDFs');
  static const docHint = UiText('WARRANTY_CARD_ACCEPTED_FORMATS', 'Accepted formats: JPG, JPEG, PNG, PDF');
  static const docMaxSize = UiText('WARRANTY_CARD_MAX_FILE_SIZE', 'Maximum file size: 5 MB');
  static const docMaxFiles = UiText('WARRANTY_CARD_MAX_FILES_ALLOWED', 'Maximum 3 files allowed');

  // The old document pages' titles, prompts and instruction lines.
  static const warrantyTitle = UiText('WARRANTY_CARD_TITLE', 'Warranty Card');
  static const handoverTitle = UiText('ASSET_HANDOVER_DOCUMENT_TITLE', 'Asset Handover Document');
  static const certificateTitle = UiText('INSTALLATION_COMPLETION_CERTIFICATE_TITLE', 'Installation Completion Certificate');
  static const warrantyPrompt = UiText('WARRANTY_CARD_UPLOAD_PROMPT', 'Please Upload Warranty Card');
  static const handoverPrompt = UiText('ASSET_HANDOVER_DOCUMENT_UPLOAD_PROMPT', 'Please Upload Asset Handover Document');
  static const certificatePrompt = UiText(
    'INSTALLATION_COMPLETION_CERTIFICATE_UPLOAD_PROMPT',
    'Please Upload Installation Completion Certificate',
  );
  static const warrantyInstructions = UiText('WARRANTY_CARD_UPLOAD_INSTRUCTIONS', 'Upload Instructions');
  static const iccHandoverInstructions = UiText('ICC_AND_HANDOVER_UPLOAD_INSTRUCTIONS', 'Upload Instructions');
  static const handoverFormats = UiText('ASSET_HANDOVER_DOCUMENT_ACCEPTED_FORMATS', 'Accepted formats: JPG, JPEG, PNG, PDF');
  static const handoverMaxSize = UiText('ASSET_HANDOVER_DOCUMENT_MAX_FILE_SIZE', 'Maximum file size: 5 MB');
  static const handoverMaxFiles = UiText('ASSET_HANDOVER_DOCUMENT_MAX_FILES_ALLOWED', 'Maximum 3 files allowed');
  static const certificateFormats = UiText(
    'INSTALLATION_COMPLETION_CERTIFICATE_ACCEPTED_FORMATS',
    'Accepted formats: JPG, JPEG, PNG, PDF',
  );
  static const certificateMaxSize = UiText('INSTALLATION_COMPLETION_CERTIFICATE_MAX_FILE_SIZE', 'Maximum file size: 5 MB');
  static const certificateMaxFiles = UiText(
    'INSTALLATION_COMPLETION_CERTIFICATE_MAX_FILES_ALLOWED',
    'Maximum 3 files allowed',
  );
  static const docAddFile = UiText('NEW_UI_DOC_ADD_FILE', 'Add photo or PDF');
  static const docRemove = UiText('NEW_UI_DOC_REMOVE', 'Remove file');
  static const docUploadPdf = UiText('WARRANTY_CARD_UPLOAD_PDF', 'Upload PDF');
  static const docUploadPdfSub = UiText('NEW_UI_DOC_UPLOAD_PDF_SUB', 'Pick a PDF from the phone');
  static const docOnlyPdf = UiText('WARRANTY_CARD_ONLY_PDF_ALLOWED', 'Only PDF files are allowed');
  static const docFailed = UiText('NEW_UI_DOC_FAILED', "Couldn't use this file. Please try again.");

  // ---- Viewer ----
  static const viewerClose = UiText('NEW_UI_VIEWER_CLOSE', 'Close');
  static const viewerFailed = UiText('PDF_VIEWER_FAILED_TO_LOAD_DOCUMENT', "Couldn't open this file.");
  static const viewerPage = UiText('NEW_UI_VIEWER_PAGE', 'Page {n} of {total}');
  static const open = UiText('NEW_UI_OPEN_FILE', 'Open {name}');

  // ---- Invoice and Send (I4) ----
  static const invoiceSend = UiText('NEW_UI_SEND_TITLE', 'Invoice and Send');
  static const invoice = UiText('NEW_UI_SEND_INVOICE', 'Invoice');
  static const invoiceFile = UiText('NEW_UI_SEND_INVOICE_FILE', 'Manufacturer invoice (file)');
  static const invoiceNoFile = UiText('NEW_UI_SEND_INVOICE_NO_FILE', 'No file selected');
  static const invoiceUpload = UiText('NEW_UI_SEND_INVOICE_UPLOAD', 'Upload invoice');
  static const invoiceNumber = UiText('NEW_UI_SEND_INVOICE_NUMBER', 'Manufacturer invoice number');
  static const invoiceNumberHint = UiText('NEW_UI_SEND_INVOICE_NUMBER_HINT', 'e.g. INV-30981');
  static const otherDocs = UiText('NEW_UI_SEND_OTHER_DOCS', 'Other documents');
  /// The old summary's section for extra uploads (direct text there).
  static const otherDocsStep = UiText.direct('Installation Completion Report');
  static const otherDocsHint = UiText('NEW_UI_SEND_OTHER_DOCS_HINT', 'Any other installation papers');
  static const attention = UiText('NEW_UI_SEND_ATTENTION', 'Attention');
  static const finishFirst = UiText('NEW_UI_SEND_FINISH_FIRST', 'Finish the other steps first');
  static const stillOpen = UiText('NEW_UI_SEND_STILL_OPEN', 'Still open: {steps}.');
  static const continueText = UiText('NEW_UI_CONTINUE', 'Continue');
  static const sending = UiText('NEW_UI_SEND_SENDING', 'Sending…');
  static const sent = UiText('OVERALL_ASSET_SUMMARY_ALL_ASSETS_SUBMITTED_SUCCESSFULLY', 'Report sent for approval');

  // ---- Sending and results (I5) ----
  static const sendingTitle = UiText('NEW_UI_SENDING_TITLE', 'Sending report');
  static const sendingBody = UiText('NEW_UI_SENDING_BODY', 'Keep the app open. Your report is already saved on this phone.');
  static const partDetails = UiText('NEW_UI_SENDING_PART_DETAILS', 'Report details');
  static const partPhotos = UiText('NEW_UI_SENDING_PART_PHOTOS', 'Photos and documents');
  static const partForms = UiText('NEW_UI_SENDING_PART_FORMS', 'Forms and units');
  static const partFinal = UiText('NEW_UI_SENDING_PART_FINAL', 'Final check');
  static const partSent = UiText('NEW_UI_SENDING_SENT', 'Sent');
  static const partSending = UiText('NEW_UI_SENDING_NOW', 'Sending');
  static const partWaiting = UiText('NEW_UI_SENDING_WAITING', 'Waiting');
  static const sendLater = UiText('NEW_UI_SENDING_LATER', 'Save and send later');
  static const sentTitle = UiText('NEW_UI_SENT_TITLE', 'Report sent');
  static const sentBody = UiText('NEW_UI_SENT_BODY', "It's now under Pending approval until the reviewer decides.");
  static const sentSubmitted = UiText('NEW_UI_SENT_SUBMITTED', 'Submitted for review');
  static const sentAllParts = UiText('NEW_UI_SENT_ALL_PARTS', 'All parts uploaded');
  static const sentPending = UiText('NEW_UI_SENT_PENDING', 'Pending approval');
  static const sentPendingSub = UiText('NEW_UI_SENT_PENDING_SUB', 'The reviewer will decide');
  static const backToReports = UiText('NEW_UI_SENT_BACK', 'Back to reports');
  static const nextInstallation = UiText('NEW_UI_SENT_NEXT', 'Next installation');
  static const notSentTitle = UiText('NEW_UI_NOT_SENT_TITLE', 'Report not sent');
  static const notSentBody = UiText(
    'NEW_UI_NOT_SENT_BODY',
    "Your report is saved on this phone. Nothing is lost. Choose Submit later to send it from Home when you're back online.",
  );
  static const submitLater = UiText('NEW_UI_NOT_SENT_LATER', 'Submit later');
  static const tryAgain = UiText('NEW_UI_NOT_SENT_RETRY', 'Try again');
  static const sendingMany = UiText('NEW_UI_SENDING_MANY', 'Sending {total} reports');
  static const sentOfTotal = UiText('NEW_UI_SENDING_N_OF_TOTAL', '{n} of {total} sent');

  // I6 rejected report and fixes.
  static const rejectedOn = UiText('NEW_UI_REJ_ON', 'Rejected on {date}');
  static const rejectedHint = UiText('NEW_UI_REJ_HINT', 'Fix the steps marked Needs fix, then resubmit.');
  static const allFixed = UiText('NEW_UI_REJ_ALL_FIXED', 'All fixes done');
  static const allFixedBody = UiText('NEW_UI_REJ_ALL_FIXED_BODY', 'Tap Re-Submit for Approval to send your fixes to the reviewer.');
  static const resubmit = UiText.direct('Re-Submit for Approval');
  static const fixMoreOne = UiText('NEW_UI_REJ_FIX_MORE_ONE', 'Fix 1 more step to resubmit');
  static const fixMore = UiText('NEW_UI_REJ_FIX_MORE', 'Fix {n} more steps to resubmit');

  // Hub "Submit Report" (final prototype): replaces the Invoice and Send step.
  // The old summary's button was CORE_COMMON_SUBMIT ("Submit").
  static const submitReport = UiText('NEW_UI_REPORT_SUBMIT', 'Submit Report');
  static const rectificationLabel = UiText('NEW_UI_RECTIFICATION', 'Rectification');
  static const finishMoreOne = UiText('NEW_UI_REPORT_FINISH_MORE_ONE', 'Finish 1 more step to submit');
  static const finishMore = UiText('NEW_UI_REPORT_FINISH_MORE', 'Finish {n} more steps to submit');
  static const submitAnyway = UiText('NEW_UI_REPORT_SUBMIT_ANYWAY', 'Submit anyway?');
  static const notDoneOne = UiText('NEW_UI_REPORT_NOT_DONE_ONE', '1 step is not done');
  static const notDone = UiText('NEW_UI_REPORT_NOT_DONE', '{n} steps are not done');
  static const goBack = UiText('NEW_UI_GO_BACK', 'Go Back');
  static const submit = UiText('CORE_COMMON_SUBMIT', 'Submit');
  static const reviewer = UiText('NEW_UI_REJ_REVIEWER', 'Reviewer:');
  static const reviewerNotes = UiText('SUBMIT_FOR_APPROVAL_REJECTION_REASONS', 'Rejection Reasons');
  static const fixNotesHint = UiText('NEW_UI_REJ_NOTES_HINT', 'Fix what the reviewer asked for below, then tap Save.');

  // Review (I8): read-only summary of a submitted report.
  static const reviewHint = UiText(
    'NEW_UI_REVIEW_HINT',
    'Check what the field staff sent. Tap Add More Details to complete the report and send it for approval.',
  );
  static const reviewUnits = UiText('NEW_UI_REVIEW_UNITS', 'Units');

  // Supervisor Reject on a unit (old asset summary's send-back pop-up).
  static const reject = UiText.direct('Reject');
  static const rejectTitle = UiText('ASSET_SUMMARY_REJECTION_REASON', 'Rejection Reason');
  static const rejectReason = UiText('ASSET_SUMMARY_REASON', 'Reason');
  static const rejectDetails = UiText('ASSET_SUMMARY_ADDITIONAL_DETAILS', 'Additional Details');
  static const rejectDetailsHint = UiText('ASSET_SUMMARY_DETAILS_FOR_SELECTED_REASON', 'Details for the selected reason');
  static const rejectAddReason = UiText('ASSET_SUMMARY_ADD_REASON', 'Add reason');
  static const rejectBack = UiText('ASSET_SUMMARY_BACK', 'Back');
  static const rejectSubmit = UiText('ASSET_SUMMARY_SUBMIT', 'Submit');
  static const rejectNeedReason = UiText(
    'ASSET_SUMMARY_SELECT_REASON_OR_ENTER_ADDITIONAL_DETAILS',
    'Select a reason or enter additional details',
  );
  static const rejectRemove = UiText('NEW_UI_REJECT_REMOVE_REASON', 'Remove reason');
  static const rejectSending = UiText('NEW_UI_REJECT_SENDING', 'Sending back to the field staff…');
  static const rejectSent = UiText('NEW_UI_REJECT_SENT', 'Sent back to the field staff');
  static const rejectFailed = UiText('NEW_UI_REJECT_FAILED', "Couldn't send it back");
  static const rejectFailedBody = UiText(
    'NEW_UI_REJECT_FAILED_BODY',
    'Check your connection and try again.',
  );
  static const reviewForms = UiText('NEW_UI_REVIEW_FORMS', 'Forms');
  static const reviewDocuments = UiText('NEW_UI_REVIEW_DOCUMENTS', 'Documents');
  static const reviewNone = UiText('NEW_UI_REVIEW_NONE', 'Nothing added yet');
}
