import 'ui_text.dart';

/// AMC list texts (A1). Tab, date and action names reuse the old AMC keys.
abstract final class AmcText {
  static const title = UiText('NEW_UI_AMC_TITLE', 'AMC Visits');
  /// Bookmarked page title on its AMC tab (old UI key).
  static const bookmarksTitle = UiText('AMC_BOOKMARKS_TITLE', 'Bookmarked');
  static const count = UiText('NEW_UI_AMC_COUNT', '{n} AMC visits');
  static const countOne = UiText('NEW_UI_AMC_COUNT_ONE', '1 AMC visit');
  static const loadFailed = UiText('AMC_SELECT_FACILITY_FAILED_TO_LOAD_VISITS', 'Could not load visits');
  static const empty = UiText('AMC_INBOX_NO_VISITS_TO_DISPLAY', 'No visits to display');
  static const noMatch = UiText('COMMON_NO_MATCHING_FACILITIES_FOUND', 'No matching facilities found');
  static const clearSearch = UiText('NEW_UI_AMC_CLEAR_SEARCH', 'Clear search');

  // Tabs (old list names).
  static const tabAssigned = UiText('AMC_REPORT_HOME_NEW_AMC_REPORT', 'New AMC Report');
  static const tabPendingCode = UiText('AMC_DRAFT_PENDING_OTP_APPROVAL', 'Pending OTP Approval');
  static const tabPending = UiText('AMC_DRAFT_PENDING_APPROVAL', 'Pending Approval');
  static const tabRejected = UiText('INBOX_REJECTED', 'Rejected');
  static const tabApproved = UiText('INBOX_APPROVED', 'Approved');

  static const statusNew = UiText('NEW_UI_STATUS_NEW', 'New');
  static const statusInProgress = UiText('NEW_UI_STATUS_IN_PROGRESS', 'In progress');

  // Card details.
  static const amcNumber = UiText('AMC_NUMBER', 'AMC Number');
  static const amcDate = UiText('AMC_SELECT_FACILITY_AMC_DATE', 'AMC Date');
  static const rejectedDate = UiText('CORE_COMMON_REJECTED_DATE', 'Rejected Date');
  static const approvedDate = UiText('CORE_COMMON_APPROVED_DATE', 'Approved Date');

  // Card actions.
  static const startReport = UiText('NEW_UI_AMC_START', 'Start AMC Visit');
  static const continueReport = UiText('NEW_UI_AMC_CONTINUE', 'Continue AMC Visit');
  static const submit = UiText('AMC_SELECT_FACILITY_SUBMIT_FOR_APPROVAL', 'Submit for Approval');
  static const enterCode = UiText('NEW_UI_AMC_ENTER_CODE', 'Enter Code');
  static const view = UiText('SUBMIT_FOR_APPROVAL_VIEW', 'View');

  static const bookmark = UiText('AMC_BOOKMARKS_ADD', 'Bookmark');
  static const removeBookmark = UiText('AMC_BOOKMARKS_REMOVE', 'Remove bookmark');
  static const bookmarkOnline = UiText('AMC_BOOKMARKS_ONLINE_REQUIRED', 'Connect to the internet to bookmark');
  static const bookmarkFailed = UiText('AMC_BOOKMARKS_SAVE_FAILED', 'Could not save the bookmark');

  // Visit report (A2).
  static const formTitle = UiText('AMC_HOME_AMC_REPORT', 'AMC Report');
  static const formSub = UiText('NEW_UI_AMC_FORM_SUB', 'Checklist and readings');
  static const photosTitle = UiText('CORE_COMMON_IMAGES', 'Images');
  static const photosSub = UiText('NEW_UI_AMC_PHOTOS_SUB', 'Name board selfie');
  static const selfieHint = UiText('AMC_MEDIA_UPLOAD_SELFIE_INSTRUCTION', 'Take a selfie at the site with the system');
  static const photoCount = UiText('NEW_UI_AMC_PHOTO_COUNT', '{n} photos');
  static const sendSub = UiText('NEW_UI_AMC_SEND_SUB', 'Code from the health staff');
  static const formFirst = UiText('NEW_UI_AMC_FORM_FIRST', 'Fill the AMC report first');
  static const failedSend = UiText(
    'NEW_UI_AMC_FAILED_SEND',
    'The last send of this report failed. It is retried when you send again.',
  );
  static const sending = UiText('NEW_UI_INST_SENDING', 'Sending');
  static const notSent = UiText('NEW_UI_INST_NOT_SENT', 'Report not sent');

  // End user code (old AMC OTP page).
  static const codeTitle = UiText('AMC_OTP_INSTRUCTION', 'Please ask for AMC Service completion code from the Health Staff');
  // Old sentence: <1> <name> <2> <masked phone><last 4 digits>.
  static const codeSentTo1 = UiText('AMC_OTP_RECEIVER_INSTRUCTION_1', 'AMC Service completion code has been sent to');
  static const codeSentTo2 = UiText('AMC_OTP_RECEIVER_INSTRUCTION_2', 'on mobile number');
  static const codeMaskedPhone = UiText('AMC_OTP_MASKED_PHONE', '******');
  static const codeLabel = UiText('AMC_OTP_ENTER_CODE', 'Enter code');
  static const codeResend = UiText('AMC_OTP_RESEND_CODE', 'Resend AMC Service completion code');
  static const codeResending = UiText('AMC_OTP_RESENDING', 'Resending…');
  static const codeResent = UiText('AMC_OTP_RESEND_SUCCESS', 'Code sent again');
  static const codeVerified = UiText('AMC_OTP_VERIFY_SUCCESS', 'Code verified. Report sent for approval.');
  static const codeNetwork = UiText('AMC_OTP_NETWORK_WARNING', 'You need internet to submit the code.');
  static const codeSubmit = UiText('CORE_COMMON_SUBMIT', 'Submit');

  // A3 sending, rework and summary.
  static const notSentBody = UiText(
    'NEW_UI_AMC_NOT_SENT_BODY',
    'Your AMC report is saved on this phone. Nothing is lost. Try again now, or send it later from the visit.',
  );
  static const sendAgain = UiText('NEW_UI_AMC_SEND_AGAIN', 'Send again');
  static const rejectedTitle = UiText('INBOX_REJECTED', 'Rejected');
  static const rejectedBody = UiText('NEW_UI_AMC_REJ_BODY', 'The reviewer sent this AMC report back. Fix the report, then resubmit.');
  static const reasonsTitle = UiText('AMC_MEDIA_UPLOAD_REJECTION_LIST', 'Rejection list');
  static const noReasons = UiText('AMC_MEDIA_UPLOAD_NO_REJECTION_REASONS_FOUND', 'No rejection reasons found');
  static const tickReasons = UiText('NEW_UI_AMC_TICK_REASONS', 'Tick each reason once you have fixed it.');
  static const summaryTitle = UiText('NEW_UI_AMC_SUMMARY_TITLE', 'AMC report summary');
  static const noPhotos = UiText('NEW_UI_AMC_NO_PHOTOS', 'No images added');

  // ---- Final prototype (AMC Visits) ----
  static const search = UiText('NEW_UI_AMC_SEARCH', 'Search facilities');
  static const sortDueSoonest = UiText('NEW_UI_AMC_SORT_DUE_SOON', 'Due date: soonest first');
  static const sortDueLatest = UiText('NEW_UI_AMC_SORT_DUE_LATE', 'Due date: latest first');
  static const sortName = UiText('NEW_UI_AMC_SORT_NAME', 'Facility name: A to Z');
  static const sortPlace = UiText('NEW_UI_AMC_SORT_PLACE', 'Place: district, block');
  static const filterTitle = UiText('NEW_UI_AMC_FILTER_TITLE', 'Filter visits by');
  static const filterApply = UiText('NEW_UI_AMC_FILTER_APPLY', 'Show visits');
  static const fDue = UiText('NEW_UI_AMC_FILTER_DUE', 'Due date');
  static const dueWeek = UiText('NEW_UI_AMC_DUE_WEEK', 'Due this week');
  static const dueMonth = UiText('NEW_UI_AMC_DUE_MONTH', 'Due this month');
  static const clearAll = UiText('NEW_UI_AMC_CLEAR_ALL', 'Clear search and filters');
  static const lastService = UiText('NEW_UI_AMC_LAST_SERVICE', 'Last Service');
  /// Last Service of a first visit: there is no earlier service.
  static const noServiceYet = UiText('NEW_UI_AMC_NO_SERVICE_YET', 'No service yet');
  static const dueDate = UiText('NEW_UI_AMC_DUE_DATE', 'Due Date');
  static const dueTodayDate = UiText('NEW_UI_AMC_DUE_TODAY', '{date} · Today');
  static const codeLine = UiText(
    'NEW_UI_AMC_CODE_LINE',
    'Report complete. Get the 4-digit code from the health staff to send it.',
  );
  static const codeStep = UiText('NEW_UI_AMC_CODE_STEP', 'Code and Send');
  static const tickMoreOne = UiText('NEW_UI_AMC_TICK_MORE_ONE', 'Tick 1 more reason to resubmit');
  static const tickMore = UiText('NEW_UI_AMC_TICK_MORE', 'Tick {n} more reasons to resubmit');
  static const healthStaff = UiText('NEW_UI_AMC_HEALTH_STAFF', 'Health staff');
  static const phoneNumber = UiText('NEW_UI_AMC_PHONE', 'Phone number');
  static const resendIn = UiText('NEW_UI_AMC_RESEND_IN', 'Resend code in {n}s');
  static const codeLater = UiText('NEW_UI_AMC_CODE_LATER', 'Save and Get Code Later');
  static const codeLaterDone = UiText('NEW_UI_AMC_CODE_LATER_DONE', 'Saved. Enter the code under Pending code.');
  static const sentSaved = UiText('NEW_UI_AMC_SENT_SAVED', 'Saved on this phone');
  static const sentSavedSub = UiText('NEW_UI_AMC_SENT_SAVED_SUB', 'Kept until the report is approved');
  static const sentVerified = UiText('NEW_UI_AMC_SENT_VERIFIED', 'Code verified and submitted');
  static const sentVerifiedSub = UiText('NEW_UI_AMC_SENT_VERIFIED_SUB', 'Health staff code matched');
  static const sentPendingSub = UiText('NEW_UI_AMC_SENT_PENDING_SUB', "You'll be notified of the decision");
  static const backToVisits = UiText('NEW_UI_AMC_BACK_TO_VISITS', 'Back to AMC Visits');
  static const nextVisit = UiText('NEW_UI_AMC_NEXT_VISIT', 'Next AMC Visit');
  static const visitDate = UiText('NEW_UI_AMC_VISIT_DATE', 'Visit Date');
}
