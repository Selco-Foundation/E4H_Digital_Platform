import 'ui_text.dart';

/// Texts for the new Assessment screens (S1–S2). Old keys where the old
/// assessment pages showed the same text.
abstract final class AssessmentText {
  static const title = UiText('ASSESSMENT_HOME_ASSESSMENT', 'Assessment');
  static const tabRemote = UiText('ASSESSMENT_WORK_HOME_NEW_REMOTE', 'New Remote');
  static const tabOnSite = UiText('ASSESSMENT_WORK_HOME_NEW_ON_SITE', 'New On-site');
  static const drafts = UiText('ASSESSMENT_DRAFT_TITLE', 'Drafts');
  static const count = UiText('NEW_UI_ASSESS_COUNT', '{n} facilities');
  static const countOne = UiText('NEW_UI_ASSESS_COUNT_ONE', '1 facility');
  static const loadFailed = UiText('ASSESSMENT_SELECT_FACILITY_FAILED_TO_LOAD', 'Failed to load facilities');
  static const empty = UiText('ASSESSMENT_SELECT_FACILITY_NO_FACILITIES_FOUND', 'No facilities found');
  static const noMatch = UiText('COMMON_NO_MATCHING_FACILITIES_FOUND', 'No matching facilities found');
  static const clearSearch = UiText('NEW_UI_AMC_CLEAR_SEARCH', 'Clear search');
  static const loadMoreFailed = UiText('ASSESSMENT_SELECT_FACILITY_LOAD_MORE_FAILED_RETRY', 'Could not load more. Tap to retry');
  static const noRole = UiText('NEW_UI_ASSESS_NO_ROLE', 'You have no assessment work assigned.');

  // Card.
  static const status = UiText('CORE_COMMON_STATUS', 'Status');
  static const state = UiText('CORE_COMMON_STATE', 'State');
  static const district = UiText('CORE_COMMON_DISTRICT', 'District');
  static const block = UiText('CORE_COMMON_BLOCK', 'Block');
  static const start = UiText('ASSESSMENT_SELECT_FACILITY_START_ASSESSMENT', 'Start Assessment');
  static const openDraft = UiText('ASSESSMENT_BOOKMARKS_OPEN_DRAFT', 'Open draft');
  static const statusScheduled = UiText('ASSESSMENT_SELECT_FACILITY_STATUS_SCHEDULED', 'Scheduled');
  static const statusNoAnswer = UiText('ASSESSMENT_SELECT_FACILITY_STATUS_NO_ANSWER', 'No answer');
  static const statusWrongNumber = UiText('ASSESSMENT_SELECT_FACILITY_STATUS_WRONG_NUMBER', 'Wrong number');
  static const statusQualified = UiText('ASSESSMENT_SELECT_FACILITY_STATUS_QUALIFIED', 'Qualified');
  static const statusNotQualified = UiText('ASSESSMENT_SELECT_FACILITY_STATUS_NOT_QUALIFIED', 'Not qualified');
  static const statusNew = UiText('NEW_UI_STATUS_NEW', 'New');

  // Could not reach (remote).
  static const couldNotReach = UiText('ASSESSMENT_SELECT_FACILITY_COULD_NOT_REACH', "Couldn't reach the facility?");
  static const noAnswer = UiText('ASSESSMENT_SELECT_FACILITY_NO_ANSWER_REASON', 'No answer');
  static const wrongNumber = UiText('ASSESSMENT_SELECT_FACILITY_WRONG_NUMBER_REASON', 'Wrong number');
  static const updateStatus = UiText('ASSESSMENT_SELECT_FACILITY_UPDATE_STATUS', 'Update status');
  static const statusUpdated = UiText('ASSESSMENT_SELECT_FACILITY_STATUS_UPDATE_SUCCESS', 'Status updated');
  static const statusUpdateFailed = UiText('ASSESSMENT_SELECT_FACILITY_STATUS_UPDATE_FAILED', 'Could not update the status');
  static const draftLoadFailed = UiText('ASSESSMENT_DRAFT_LOAD_FAILED', 'Could not open the draft');

  // Bookmarks.
  static const bookmark = UiText('ASSESSMENT_BOOKMARKS_ADD', 'Bookmark');
  static const removeBookmark = UiText('ASSESSMENT_BOOKMARKS_REMOVE', 'Remove bookmark');
  static const bookmarkOnline = UiText('ASSESSMENT_BOOKMARKS_ONLINE_REQUIRED', 'Connect to the internet to bookmark');
  static const bookmarkFailed = UiText('ASSESSMENT_BOOKMARKS_SAVE_FAILED', 'Could not save the bookmark');

  // S2 drafts, form and sent.
  static const draftsEmpty = UiText('ASSESSMENT_DRAFT_EMPTY', 'No drafts');
  static const draftPending = UiText('ASSESSMENT_DRAFT_PENDING', 'Pending');
  static const draftBlocked = UiText('ASSESSMENT_DRAFT_BLOCKED', 'Blocked');
  static const sendDrafts = UiText('ASSESSMENT_DRAFT_SYNC', 'Sync');
  static const draftsSending = UiText('ASSESSMENT_DRAFT_SYNCING', 'Syncing…');
  static const draftsSent = UiText('ASSESSMENT_DRAFT_SYNC_COMPLETE', 'All drafts sent');
  static const draftsPartly = UiText('ASSESSMENT_DRAFT_SYNC_PARTIAL', 'Some drafts could not be sent');
  static const kind = UiText('NEW_UI_ASSESS_KIND', 'Assessment');
  static const kindRemote = UiText('ASSESSMENT_DRAFT_REMOTE', 'Remote');
  static const kindOnSite = UiText('ASSESSMENT_DRAFT_ON_SITE', 'On-site');
  static const facilityType = UiText('ASSESSMENT_DRAFT_FACILITY_TYPE', 'Facility type');
  static const failureReason = UiText('ASSESSMENT_DRAFT_FAILURE_REASON', 'Failure reason');
  static const sentTitle = UiText('ASSESSMENT_FORM_SUBMITTED_TITLE', 'Assessment submitted');
  static const sentBody = UiText('ASSESSMENT_FORM_SUBMITTED_DESCRIPTION', 'The assessment was submitted successfully.');
  static const backToList = UiText('NEW_UI_ASSESS_BACK', 'Back to assessments');
}
