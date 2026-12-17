import 'package:flutter/widgets.dart';

import '../../utils/extensions.dart';

/// A localisation key with the design's English text. [BuildContext.ui]
/// shows the server's message only, like the old UI: a key missing on the
/// server shows as the key. [en] is the text to upload
/// (`NEW_UI_LOCALISATION.md`, `tool/new_ui_keys.py`).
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
    return translate(t.key);
  }

  /// [ui] with `{name}` placeholders filled.
  String uiArgs(UiText t, Map<String, Object> args) {
    var v = ui(t);
    args.forEach((k, a) => v = v.replaceAll('{$k}', '$a'));
    return v;
  }
}
