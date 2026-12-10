import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/app_init/app_init.dart';
import '../../blocs/localization/localization.dart';

/// Languages from the app config (MDMS), as the language menu shows them.
List<FieldLanguage> appLanguages(BuildContext context) {
  final config = context.read<AppInitialization>().cachedAppConfig?.appConfig?.appConfig?.firstOrNull;
  return [for (final l in config?.languages ?? const []) FieldLanguage(code: l.value, nativeName: l.label)];
}

String? currentLanguage(BuildContext context) => context.read<LocalizationBloc>().locale;

/// Switches the whole app; the choice is saved by the localisation bloc.
void switchLanguage(BuildContext context, String code) {
  final config = context.read<AppInitialization>().cachedAppConfig?.appConfig?.appConfig?.firstOrNull;
  context.read<LocalizationBloc>().add(LocalizationEvent.onSelect(locale: code, moduleList: config?.backendInterface));
}
