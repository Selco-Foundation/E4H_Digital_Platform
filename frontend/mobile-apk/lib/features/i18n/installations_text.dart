import 'ui_text.dart';

/// Installations list and Bookmarked texts (P5).
abstract final class InstallationsText {
  static const title = UiText('NEW_UI_INST_TITLE', 'Installations');
  static const search = UiText('NEW_UI_INST_SEARCH', 'Search end users');
  static const clearSearch = UiText('NEW_UI_INST_CLEAR_SEARCH', 'Clear search');
  static const sort = UiText('CORE_COMMON_SORT', 'Sort');
  static const filter = UiText('NEW_UI_INST_FILTER', 'Filter');
  static const count = UiText('NEW_UI_INST_COUNT', '{n} installations');
  static const countOne = UiText('NEW_UI_INST_COUNT_ONE', '1 installation');
  static const download = UiText('NEW_UI_INST_DOWNLOAD', 'Download');
  static const offline = UiText('NEW_UI_INST_OFFLINE', 'No network. Showing what is saved on this phone, so the list may be partial.');
  static const loadFailed = UiText('NEW_UI_INST_LOAD_FAILED', 'Could not load installations');
  static const retry = UiText('CORE_COMMON_RETRY', 'Try again');

  static const emptyTitle = UiText('NEW_UI_INST_EMPTY', 'No installations here');
  static const noMatchTitle = UiText('NEW_UI_INST_NO_MATCH', 'No installations match');
  static const clearAll = UiText('NEW_UI_INST_CLEAR_ALL', 'Clear search and filters');

  static const statusNew = UiText('NEW_UI_STATUS_NEW', 'New');
  static const statusProgress = UiText('NEW_UI_STATUS_IN_PROGRESS', 'In progress');
  static const statusSync = UiText('NEW_UI_STATUS_WAITING_SYNC', 'Waiting to sync');

  static const solarSystem = UiText('NEW_UI_INST_SOLAR_SYSTEM', 'Solar System:');
  static const state = UiText('NEW_UI_INST_STATE', 'State:');
  static const startDate = UiText('NEW_UI_INST_START_DATE', 'Start Date:');
  static const project = UiText('NEW_UI_INST_PROJECT', 'Project:');
  static const filled = UiText('NEW_UI_INST_FILLED', 'Filled');

  static const startInstallation = UiText('NEW_UI_INST_START', 'Start Installation');
  static const continueInstallation = UiText('NEW_UI_INST_CONTINUE', 'Continue Installation');
  static const openReport = UiText('NEW_UI_INST_OPEN_REPORT', 'Open Report');
  static const submitNow = UiText('NEW_UI_INST_SUBMIT_NOW', 'Submit Now');
  static const sending = UiText('NEW_UI_INST_SENDING', 'Sending');
  static const fixAndResubmit = UiText('NEW_UI_INST_FIX', 'Fix and resubmit');
  static const viewSummary = UiText('NEW_UI_INST_VIEW_SUMMARY', 'View Summary');
  static const review = UiText('NEW_UI_INST_REVIEW', 'Review report');
  static const sent = UiText('NEW_UI_INST_SENT', 'Report sent');
  static const notSent = UiText('NEW_UI_INST_NOT_SENT', 'Report not sent');
  static const notSentBody = UiText(
    'NEW_UI_INST_NOT_SENT_BODY',
    'It is saved on this phone. Try again when you have network.',
  );

  static const expand = UiText('NEW_UI_EXPAND', 'Expand');
  static const collapse = UiText('NEW_UI_COLLAPSE', 'Collapse');
  static const bookmark = UiText('INSTALLATION_BOOKMARKS_ADD', 'Bookmark');
  static const removeBookmark = UiText('INSTALLATION_BOOKMARKS_REMOVE', 'Remove bookmark');
  static const bookmarkOnline = UiText('INSTALLATION_BOOKMARKS_ONLINE_REQUIRED', 'Connect to the internet to bookmark');
  static const bookmarkFailed = UiText('INSTALLATION_BOOKMARKS_SAVE_FAILED', 'Could not save the bookmark');
  static const bookmarkAdded = UiText(
    'NEW_UI_BOOKMARK_ADDED',
    'Bookmarked. This report now opens and submits with no network.',
  );
  static const bookmarkRemoved = UiText('NEW_UI_BOOKMARK_REMOVED', 'Bookmark removed.');

  static const sortTitle = UiText('CORE_COMMON_SORT_BY', 'Sort by');
  static const sortNewest = UiText('CORE_COMMON_NEWEST_FIRST', 'Start date: newest first');
  static const sortOldest = UiText('CORE_COMMON_OLDEST_FIRST', 'Start date: oldest first');
  static const sortName = UiText('NEW_UI_SORT_NAME', 'Facility name: A to Z');
  static const sortPlace = UiText('NEW_UI_SORT_PLACE', 'Place: district, block');
  static const apply = UiText('NEW_UI_APPLY', 'Apply');
  static const cancel = UiText('NEW_UI_CANCEL', 'Cancel');

  static const filterTitle = UiText('NEW_UI_FILTER_TITLE', 'Filter reports by');
  static const filterClear = UiText('NEW_UI_FILTER_CLEAR', 'clear all filters');
  static const filterApply = UiText('NEW_UI_FILTER_APPLY', 'Show reports');
  static const filterSearch = UiText('NEW_UI_FILTER_SEARCH', 'Search');
  static const filterNoMatch = UiText('NEW_UI_FILTER_NO_MATCH', 'No matches');
  static const fProject = UiText('NEW_UI_FILTER_PROJECT', 'Project');
  static const fDistrict = UiText('CORE_COMMON_DISTRICT', 'District');
  static const fBlock = UiText('CORE_COMMON_BLOCK', 'Block');
  static const fDate = UiText('NEW_UI_FILTER_DATE', 'Date');
  static const last7 = UiText('NEW_UI_FILTER_LAST_7', 'Last 7 days');
  static const last30 = UiText('NEW_UI_FILTER_LAST_30', 'Last 30 days');
  static const last3m = UiText('NEW_UI_FILTER_LAST_3M', 'Last 3 months');

  static const bookmarkedTitle = UiText('INSTALLATION_BOOKMARKS_TITLE', 'Bookmarked');
  static const bookmarkedHint = UiText(
    'NEW_UI_BM_HINT',
    'Bookmarked work opens and submits with no network. Remove the bookmark when you are done.',
  );
}
