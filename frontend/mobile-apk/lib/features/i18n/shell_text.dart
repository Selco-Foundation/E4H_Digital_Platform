import 'ui_text.dart';

/// Splash, login, side menu and log-out texts (P4).
/// Keys go to the localisation server; English is the design copy.
abstract final class ShellText {
  static const poweredBy = UiText('NEW_UI_SPLASH_POWERED_BY', 'Powered by');

  static const loginTitle = UiText('NEW_UI_LOGIN_TITLE', 'Welcome');
  static const loginSubtitle = UiText('NEW_UI_LOGIN_SUBTITLE', 'Please enter your details to login.');
  static const userIdLabel = UiText.direct('User ID');
  static const userIdPlaceholder = UiText('NEW_UI_LOGIN_USER_ID_PLACEHOLDER', 'Enter user ID');
  static const userIdRequired = UiText('NEW_UI_LOGIN_USER_ID_REQUIRED', 'Enter your user ID');
  static const passwordLabel = UiText.direct('Password');
  static const passwordPlaceholder = UiText('NEW_UI_LOGIN_PASSWORD_PLACEHOLDER', 'Enter password');
  static const passwordRequired = UiText('NEW_UI_LOGIN_PASSWORD_REQUIRED', 'Enter your password');
  static const showPassword = UiText('NEW_UI_LOGIN_SHOW_PASSWORD', 'Show password');
  static const hidePassword = UiText('NEW_UI_LOGIN_HIDE_PASSWORD', 'Hide password');
  static const login = UiText('NEW_UI_LOGIN_BUTTON', 'Log in');
  static const loggingIn = UiText('NEW_UI_LOGGING_IN', 'Logging in');
  static const wrongCredentials = UiText('NEW_UI_LOGIN_WRONG_CREDENTIALS', 'Wrong user ID or password');
  static const forgotPassword = UiText.direct('Forgot Password');
  static const helpPrefix = UiText('NEW_UI_LOGIN_HELP_PREFIX', 'Trouble logging in?');
  static const helpLink = UiText('NEW_UI_LOGIN_HELP_LINK', 'Visit the Help Section');
  static const consentLabel = UiText('NEW_UI_LOGIN_CONSENT_LABEL', 'I agree to the Privacy Policy and Terms of use');
  static const changeLanguage = UiText('NEW_UI_CHANGE_LANGUAGE', 'Change language');

  static const menu = UiText('NEW_UI_MENU', 'Menu');
  static const back = UiText('CORE_COMMON_BACK', 'Back');
  static const help = UiText('NEW_UI_MENU_HELP', 'Help Section');
  static const privacy = UiText('LOGIN_PRIVACY_POLICY', 'Privacy Policy');
  static const terms = UiText('NEW_UI_TERMS_OF_USE', 'Terms of use');
  static const assessment = UiText('NEW_UI_MENU_ASSESSMENT', 'Assessment');
  static const logout = UiText('NEW_UI_LOGOUT', 'Log out');
  static const logoutTitle = UiText('NEW_UI_LOGOUT_TITLE', 'Log out?');
  static const logoutBody = UiText(
    'NEW_UI_LOGOUT_BODY',
    "Reports you haven't sent stay saved on this phone. You'll need your user ID and password to log in again.",
  );
  static const cancel = UiText('NEW_UI_CANCEL', 'Cancel');
  static const comingSoon = UiText('NEW_UI_COMING_SOON', 'Coming soon');
  static const comingSoonBody = UiText('NEW_UI_COMING_SOON_BODY', 'This part of the new app is not built yet.');
}

/// Home texts (P4).
abstract final class HomeText {
  static const resumeTitle = UiText('NEW_UI_HOME_RESUME_TITLE', 'Continue where you left');
  static const resumeBody = UiText('NEW_UI_HOME_RESUME_BODY', 'You were filling a report for {name}');
  static const resumeAmcBody = UiText('NEW_UI_HOME_RESUME_AMC_BODY', 'You were filling an AMC visit report for {name}');
  static const resumeStep = UiText('NEW_UI_HOME_RESUME_STEP', 'Step {n} of {total}');

  static const welcomeBack = UiText('NEW_UI_HOME_WELCOME_BACK', 'Welcome back');
  static const dueInstallations = UiText('NEW_UI_HOME_DUE_INSTALLATIONS', 'Due Installations');
  static const dueAmcs = UiText('NEW_UI_HOME_DUE_AMCS', 'Due AMCs');
  static const tabInstallation = UiText('NEW_UI_HOME_TAB_INSTALLATION', 'Installation');
  static const tabAmc = UiText('NEW_UI_HOME_TAB_AMC', 'AMC');
  static const needsAttention = UiText('NEW_UI_HOME_NEEDS_ATTENTION', 'Needs your attention');
  static const viewAll = UiText('NEW_UI_HOME_VIEW_ALL', 'View all');
  static const assigned = UiText.direct('New Report');
  static const approved = UiText('INBOX_APPROVED', 'Approved');
  static const pendingApproval = UiText.direct('Pending Approval');
  static const rejected = UiText('INBOX_REJECTED', 'Rejected');
  static const projects = UiText('NEW_UI_STATUS_PROJECTS', 'Projects');
  static const bookmarked = UiText('NEW_UI_STATUS_BOOKMARKED', 'Bookmarked');
  static const forReview = UiText('INBOX_FOR_REVIEW', 'For review');

  /// AMC rows use the old AMC names.
  static const amcAssigned = UiText('AMC_REPORT_HOME_NEW_AMC_REPORT', 'New AMC Report');
  static const amcPendingApproval = UiText('AMC_DRAFT_PENDING_APPROVAL', 'Pending Approval');
  static const delayed = UiText('NEW_UI_STATUS_DELAYED', 'Delayed');
  static const navHome = UiText('CORE_COMMON_HOME', 'Home');
  static const navInstallations = UiText('NEW_UI_NAV_INSTALLATIONS', 'Installations');
  static const navAmc = UiText('NEW_UI_NAV_AMC_VISITS', 'AMC visits');
  static const unsentTitle = UiText('NEW_UI_HOME_UNSENT_TITLE', 'Reports not sent');
  static const unsentBody = UiText(
    'NEW_UI_HOME_UNSENT_BODY',
    '{count} reports are saved on this phone and not sent yet.',
  );
  static const sendNow = UiText('NEW_UI_HOME_SEND_NOW', 'Send now');
  static const later = UiText('NEW_UI_HOME_LATER', 'Later');
  static const allSent = UiText('NEW_UI_HOME_ALL_SENT', 'All reports sent');
  static const sendFailed = UiText('NEW_UI_HOME_SEND_FAILED', 'Reports not sent');
}
