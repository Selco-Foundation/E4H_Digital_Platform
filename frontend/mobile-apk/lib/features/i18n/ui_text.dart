import 'package:flutter/widgets.dart';

import '../../utils/extensions.dart';

/// A localisation key with the design's English text. New-UI keys are not
/// on the localisation server yet, so [BuildContext.ui] falls back to [en]
/// when the server has no message for [key].
///
/// Rule: a text the old UI already had keeps what the old UI used: its
/// localisation key (e.g. `CORE_COMMON_RETRY`), or [UiText.direct] when the
/// old UI wrote it directly in the code. Texts new to the design use a
/// `NEW_UI_` key (to be added on the localisation server).
class UiText {
  const UiText(this.key, this.en);

  /// Plain text, not looked up (the old UI wrote this text in the code).
  const UiText.direct(this.en) : key = '';

  final String key;
  final String en;
}

extension UiTextX on BuildContext {
  String ui(UiText t) {
    if (t.key.isEmpty) return t.en;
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
