import 'ui_text.dart';

/// Forgot password texts (L2). Not in the design; written in its voice.
abstract final class ForgotText {
  static const back = UiText('NEW_UI_BACK', 'Back');
  static const phoneTitle = UiText('NEW_UI_FORGOT_TITLE', 'Forgot password?');
  static const phoneBody = UiText(
    'NEW_UI_FORGOT_BODY',
    'Enter the mobile number registered with your account. We will send an OTP to it.',
  );
  static const phoneLabel = UiText('NEW_UI_FORGOT_PHONE', 'Registered mobile number');
  static const phonePlaceholder = UiText('NEW_UI_FORGOT_PHONE_PLACEHOLDER', 'Enter 10-digit mobile number');
  static const phoneRequired = UiText('NEW_UI_FORGOT_PHONE_REQUIRED', 'Enter your registered mobile number');
  static const phoneInvalid = UiText('NEW_UI_FORGOT_PHONE_INVALID', 'Enter a 10-digit mobile number');
  static const sendOtp = UiText('NEW_UI_FORGOT_SEND_OTP', 'Send OTP');
  static const sending = UiText('NEW_UI_FORGOT_SENDING', 'Sending');

  static const otpTitle = UiText('NEW_UI_FORGOT_OTP_TITLE', 'Enter OTP');
  static const otpBody = UiText('NEW_UI_FORGOT_OTP_BODY', 'We sent a 4-digit OTP to +91 {phone}.');
  static const otpLabel = UiText('NEW_UI_FORGOT_OTP_LABEL', 'OTP');
  static const otpRequired = UiText('NEW_UI_FORGOT_OTP_REQUIRED', 'Enter the 4-digit OTP');
  static const resendOtp = UiText('NEW_UI_FORGOT_RESEND_OTP', 'Resend OTP');
  static const otpResent = UiText('NEW_UI_FORGOT_OTP_RESENT', 'OTP sent again');
  static const verify = UiText('NEW_UI_FORGOT_VERIFY', 'Continue');

  static const passwordTitle = UiText('NEW_UI_FORGOT_PASSWORD_TITLE', 'Set a new password');
  static const passwordBody = UiText('NEW_UI_FORGOT_PASSWORD_BODY', 'You will use it to log in from now on.');
  static const newPassword = UiText('NEW_UI_FORGOT_NEW_PASSWORD', 'New password');
  static const newPasswordPlaceholder = UiText('NEW_UI_FORGOT_NEW_PASSWORD_PLACEHOLDER', 'Enter new password');
  static const confirmPassword = UiText('NEW_UI_FORGOT_CONFIRM_PASSWORD', 'Re-enter new password');
  static const confirmPasswordPlaceholder = UiText(
    'NEW_UI_FORGOT_CONFIRM_PASSWORD_PLACEHOLDER',
    'Enter the same password again',
  );
  static const passwordRequired = UiText('NEW_UI_FORGOT_PASSWORD_REQUIRED', 'Enter a password');
  static const passwordMismatch = UiText('NEW_UI_FORGOT_PASSWORD_MISMATCH', 'Passwords do not match');
  static const savePassword = UiText('NEW_UI_FORGOT_SAVE', 'Save password');
  static const saving = UiText('NEW_UI_FORGOT_SAVING', 'Saving');
  static const changed = UiText('NEW_UI_FORGOT_CHANGED', 'Password changed');
  static const changedBody = UiText('NEW_UI_FORGOT_CHANGED_BODY', 'Log in with your new password.');
}

/// Help Section texts (L3, design copy).
abstract final class HelpText {
  static const title = UiText('NEW_UI_HELP_TITLE', 'Help Section');
  static const crmTitle = UiText('NEW_UI_HELP_CRM_TITLE', 'CRM Toll-free Number');
  static const crmBody = UiText(
    'NEW_UI_HELP_CRM_BODY',
    'Call our support team for help with your solar installation or AMC reports.',
  );
  static const tollFree = UiText('NEW_UI_HELP_TOLL_FREE', 'Toll-free Number:');
  static const tollFreeSoon = UiText('NEW_UI_HELP_TOLL_FREE_SOON', 'The toll-free number will be added soon.');
  static const videosTitle = UiText('NEW_UI_HELP_VIDEOS_TITLE', 'Walkthrough Video Library');
  static const videosBody = UiText(
    'NEW_UI_HELP_VIDEOS_BODY',
    'Short videos on finding, sending and downloading your installation reports.',
  );
  static const videosSoon = UiText('NEW_UI_HELP_VIDEOS_SOON', 'Walkthrough videos are coming soon.');
  static const faqTitle = UiText('NEW_UI_HELP_FAQ_TITLE', 'FAQs');
  static const faqBody = UiText(
    'NEW_UI_HELP_FAQ_BODY',
    'Quick answers about offline work, completion codes and rejected reports.',
  );

  static const faq = [
    (
      UiText('NEW_UI_HELP_FAQ_1_Q', 'Can I fill a report without network?'),
      UiText(
        'NEW_UI_HELP_FAQ_1_A',
        'Yes. Bookmark the installation while you have network. You can then fill every step offline, '
            'and it sends once you are back online.',
      ),
    ),
    (
      UiText('NEW_UI_HELP_FAQ_2_Q', 'What if I leave a report halfway?'),
      UiText(
        'NEW_UI_HELP_FAQ_2_A',
        'Everything is saved on the phone as you type. Open the installation again and continue from where you stopped.',
      ),
    ),
    (
      UiText('NEW_UI_HELP_FAQ_3_Q', 'The end user did not get the completion code. What do I do?'),
      UiText(
        'NEW_UI_HELP_FAQ_3_A',
        'Wait 30 seconds and tap Resend code. Check that the phone number is correct. '
            'If it still does not arrive, call the CRM toll-free number.',
      ),
    ),
    (
      UiText('NEW_UI_HELP_FAQ_4_Q', 'Why was my report rejected?'),
      UiText(
        'NEW_UI_HELP_FAQ_4_A',
        'The reason is shown on the card and at the top of the report. '
            'Fix only the steps marked Needs fix, then tap Resubmit for approval.',
      ),
    ),
    (
      UiText('NEW_UI_HELP_FAQ_5_Q', 'How do I download approved reports?'),
      UiText(
        'NEW_UI_HELP_FAQ_5_A',
        'Open the Approved tab. Tap Download on a card for one report, '
            'or Download at the top to pick dates, projects and districts.',
      ),
    ),
  ];

  static const loading = UiText('NEW_UI_LEGAL_LOADING', 'Loading');
  static const notConfigured = UiText('NEW_UI_LEGAL_NOT_CONFIGURED', 'This page is not available right now.');
}
