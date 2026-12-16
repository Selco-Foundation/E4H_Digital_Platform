import 'ui_text.dart';

/// Download Reports (I7) and the single report download on approved cards.
abstract final class DownloadText {
  static const title = UiText('NEW_UI_DL_TITLE', 'Download Reports');
  static const selectDate = UiText('NEW_UI_DL_SELECT_DATE', 'Select Date');
  static const approvedIn = UiText('NEW_UI_DL_APPROVED_IN', 'Approved in');
  static const from = UiText('NEW_UI_DL_FROM', 'From');
  static const to = UiText('NEW_UI_DL_TO', 'To');
  static const datePlaceholder = UiText('NEW_UI_DL_DATE_PLACEHOLDER', 'dd-mm-yyyy');
  static const pickFrom = UiText('NEW_UI_DL_PICK_FROM', 'Approved from');
  static const pickTo = UiText('NEW_UI_DL_PICK_TO', 'Approved to');
  static const badRange = UiText('NEW_UI_DL_BAD_RANGE', 'The From date must be on or before the To date.');
  static const selectProject = UiText('NEW_UI_DL_SELECT_PROJECT', 'Select Project');
  static const selectDistrict = UiText('NEW_UI_DL_SELECT_DISTRICT', 'Select District');
  static const noOptions = UiText('NEW_UI_DL_NO_OPTIONS', 'No approved reports yet.');
  static const optionsFailed = UiText('NEW_UI_DL_OPTIONS_FAILED', "Couldn't load your projects and districts. Pull down to try again.");
  static const pickEach = UiText('NEW_UI_DL_PICK_EACH', 'Pick at least one option in each section');
  static const downloadReports = UiText('NEW_UI_DL_BUTTON', 'Download Reports');
  static const downloadOne = UiText('NEW_UI_DL_BUTTON_ONE', 'Download 1 report');
  static const downloadN = UiText('NEW_UI_DL_BUTTON_N', 'Download {n} reports');
  static const counting = UiText('NEW_UI_DL_COUNTING', 'Checking how many reports match…');
  static const noneMatch = UiText('NEW_UI_DL_NONE', 'No approved reports match these options.');
  static const countFailed = UiText('NEW_UI_DL_COUNT_FAILED', "Couldn't check how many reports match. Check your network.");
  static const countRefused = UiText('NEW_UI_DL_COUNT_REFUSED', "The server couldn't count the reports right now. Try again later.");
  static const downloadingOf = UiText('NEW_UI_DL_PROGRESS', 'Downloading {n} of {total}');
  static const tooMany = UiText('NEW_UI_DL_TOO_MANY', 'Too many reports');
  static const tooManyBody = UiText(
    'NEW_UI_DL_TOO_MANY_BODY',
    'More than {max} reports match. Pick fewer projects or districts, or a shorter date range.',
  );
  static const ok = UiText('NEW_UI_DL_OK', 'OK');
  static const completed = UiText('NEW_UI_DL_DONE_TITLE', 'Download Completed');
  static const completedOne = UiText('NEW_UI_DL_DONE_ONE', '1 report has been downloaded');
  static const completedN = UiText('NEW_UI_DL_DONE_N', '{n} reports have been downloaded');
  static const partial = UiText('NEW_UI_DL_PARTIAL_TITLE', 'Some reports not downloaded');
  static const partialBody = UiText('NEW_UI_DL_PARTIAL_BODY', '{n} of {total} reports were downloaded. Try again for the rest.');
  static const failedAll = UiText('NEW_UI_DL_FAILED_TITLE', 'Download failed');
  static const failedAllBody = UiText('NEW_UI_DL_FAILED_BODY', 'No reports were downloaded. Check your network and try again.');
  static const savedIn = UiText('NEW_UI_DL_SAVED_IN', 'Saved in Downloads › {folder}');
  static const missing = UiText('NEW_UI_DL_MISSING', '{n} approved reports have no PDF yet, so they were left out.');
  static const tryAgain = UiText('NEW_UI_NOT_SENT_RETRY', 'Try again');
  static const done = UiText('NEW_UI_REPORT_STEP_DONE', 'Done');

  // Single report on an approved card.
  static const downloading = UiText('NEW_UI_DL_DOWNLOADING', 'Downloading');
  static const saved = UiText('NEW_UI_DL_SAVED', 'Report downloaded');
  static const notReady = UiText('NEW_UI_DL_NOT_READY', 'The report PDF is not ready yet');
  static const notReadyBody = UiText('NEW_UI_DL_NOT_READY_BODY', 'It is made after the QC approves the report. Try again later.');
  static const failed = UiText('NEW_UI_DL_FAILED', "Couldn't download the report");
  static const failedBody = UiText('NEW_UI_DL_FAILED_HINT', 'Check your network and try again.');
}
