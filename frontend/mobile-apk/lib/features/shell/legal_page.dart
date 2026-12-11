import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../router/app_router.dart';
import '../../utils/envConfig.dart';
import '../../utils/extensions.dart';
import '../../utils/i18_key_constants.dart' as i18;
import '../i18n/auth_text.dart';
import '../i18n/ui_text.dart';
import 'info_frame.dart';

enum LegalKind { privacy, terms }

/// Privacy Policy or Terms in the new frame. The text is the server's
/// policy page (same URL as the old app), not the design's sample text.
@RoutePage(name: 'FieldLegalRoute')
class FieldLegalPage extends StatefulWidget {
  const FieldLegalPage({super.key, required this.kind});

  final LegalKind kind;

  @override
  State<FieldLegalPage> createState() => _FieldLegalPageState();
}

class _FieldLegalPageState extends State<FieldLegalPage> {
  late final Uri? _uri = buildEnvironmentUrl(
    envConfig.variables.baseUrl,
    widget.kind == LegalKind.privacy ? envConfig.variables.privacyPolicyUrl : envConfig.variables.termsAndConditionsUrl,
  );
  WebViewController? _controller;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    final uri = _uri;
    if (uri == null) return;
    _controller =
        WebViewController()
          ..setJavaScriptMode(JavaScriptMode.unrestricted)
          ..setNavigationDelegate(
            NavigationDelegate(
              onPageStarted: (_) {
                if (mounted) setState(() => _loading = true);
              },
              onPageFinished: (_) {
                if (mounted) setState(() => _loading = false);
              },
            ),
          )
          ..loadRequest(uri);
  }

  @override
  Widget build(BuildContext context) {
    final title = context.translate(
      widget.kind == LegalKind.privacy ? i18.login.privacyPolicy : i18.login.termsAndConditions,
    );
    final controller = _controller;
    return InfoPageFrame(
      title: title,
      scrollable: false,
      body:
          controller == null
              ? FieldEmptyState(icon: FieldIcons.fileText, title: context.ui(HelpText.notConfigured))
              : ClipRRect(
                borderRadius: BorderRadius.circular(FieldRadius.xl),
                child: Stack(
                  children: [
                    WebViewWidget(controller: controller),
                    if (_loading)
                      Center(child: Semantics(label: context.ui(HelpText.loading), child: const FieldSpinner())),
                  ],
                ),
              ),
    );
  }
}

/// Opens Privacy Policy or Terms in the new frame.
Future<void> openLegal(BuildContext context, LegalKind kind) => context.router.push(FieldLegalRoute(kind: kind));
