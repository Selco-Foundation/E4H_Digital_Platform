/// Design system and screen templates for the field-staff app.
///
/// Rules: pure UI only. No API calls, no bloc, no repositories, no app or
/// client names. Screens take plain data and callbacks; each app adapts its
/// own state to them.
library;

export 'src/foundation/colors.dart';
export 'src/foundation/dimens.dart';
export 'src/foundation/icons.dart';
export 'src/foundation/theme.dart';
export 'src/foundation/typography.dart';

export 'src/components/buttons.dart';
export 'src/components/chips.dart';
export 'src/components/inputs.dart';
export 'src/components/help.dart';
export 'src/components/report_fields.dart';
export 'src/components/messages.dart';
export 'src/components/overlays.dart';
export 'src/components/pressable.dart';
export 'src/components/progress.dart';
export 'src/components/selection.dart';
export 'src/components/states.dart';
export 'src/components/layout.dart';
export 'src/components/navigation.dart';
export 'src/components/pickers.dart';
export 'src/components/home_cards.dart';
export 'src/components/page_scaffold.dart';
export 'src/components/outcome.dart';
export 'src/screens/home_screen.dart';
export 'src/screens/login_screen.dart';
export 'src/screens/splash_screen.dart';
export 'src/components/installation_card.dart';
export 'src/components/list_sheets.dart';
export 'src/screens/list_screen.dart';
export 'src/screens/report_hub_screen.dart';
export 'src/screens/scan_screen.dart';
export 'src/screens/viewer_screen.dart';
