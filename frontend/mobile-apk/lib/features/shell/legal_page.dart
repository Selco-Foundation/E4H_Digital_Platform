import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../router/app_router.dart';
import '../../utils/constants.dart';
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../i18n/auth_text.dart';
import '../i18n/ui_text.dart';
import 'info_frame.dart';
import 'policy_document.dart';

enum LegalKind { privacy, terms }

/// Privacy Policy or Terms of Use in the design's card. The text is the one
/// the web portal shows: MDMS `commonUiConfig.PrivacyPolicy` /
/// `commonUiConfig.TermsOfUse` (structure) + `rainmaker-common` (texts).
/// Works offline from the phone's copy; English when the chosen language has
/// no translation.
@RoutePage(name: 'FieldLegalRoute')
class FieldLegalPage extends StatefulWidget {
  const FieldLegalPage({super.key, required this.kind});

  final LegalKind kind;

  @override
  State<FieldLegalPage> createState() => _FieldLegalPageState();
}

class _FieldLegalPageState extends State<FieldLegalPage> {
  final _store = PolicyDocumentStore();
  PolicyDocKeys? _doc;
  Map<String, String> _english = const {};
  bool _loading = true;

  PolicyKind get _kind => widget.kind == LegalKind.privacy ? PolicyKind.privacy : PolicyKind.terms;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!_loading) setState(() => _loading = true);
    final doc = await _store.load(_kind);
    var english = const <String, String>{};
    if (doc != null) {
      try {
        english = await _store.englishTexts(_kind, await Constants().isar, doc.allKeys.toSet());
      } catch (_) {}
    }
    if (!mounted) return;
    setState(() {
      _doc = doc;
      _english = english;
      _loading = false;
    });
  }

  /// The user's language first, then English; null when neither has it.
  String? _text(String key) {
    final t = context.translate(key);
    return t != key ? t : _english[key];
  }

  @override
  Widget build(BuildContext context) {
    final title = context.translate(
      widget.kind == LegalKind.privacy ? i18.login.privacyPolicy : i18.login.termsAndConditions,
    );
    final doc = _doc;
    final Widget body;
    if (_loading) {
      body = Padding(
        padding: const EdgeInsets.only(top: FieldSpace.s8),
        child: Center(child: Semantics(label: context.ui(HelpText.loading), child: const FieldSpinner())),
      );
    } else if (doc == null) {
      body = FieldEmptyState(icon: FieldIcons.fileText, title: context.ui(HelpText.notConfigured));
    } else {
      body = Padding(
        padding: const EdgeInsets.only(bottom: FieldSpace.s4),
        child: FieldPolicyDocument(sections: policySections(doc, _text)),
      );
    }
    return InfoPageFrame(title: title, body: body);
  }
}

/// Opens Privacy Policy or Terms in the new frame.
Future<void> openLegal(BuildContext context, LegalKind kind) => context.router.push(FieldLegalRoute(kind: kind));
