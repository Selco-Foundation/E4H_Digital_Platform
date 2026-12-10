import 'package:flutter/widgets.dart';

import '../../utils/extensions.dart';

/// A localisation key with the design's English text. New-UI keys are not
/// on the localisation server yet, so [BuildContext.ui] falls back to [en]
/// when the server has no message for [key].
class UiText {
  const UiText(this.key, this.en);

  final String key;
  final String en;
}

extension UiTextX on BuildContext {
  String ui(UiText t) {
    final v = translate(t.key);
    return v == t.key ? t.en : v;
  }

  /// [ui] with `{name}` placeholders filled.
  String uiArgs(UiText t, Map<String, Object> args) {
    var v = ui(t);
    args.forEach((k, a) => v = v.replaceAll('{$k}', '$a'));
    return v;
  }
}
