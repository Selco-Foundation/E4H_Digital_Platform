import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';
import 'pressable.dart';
import 'progress.dart';

enum FieldModalIcon { success, warning, error }

/// Centred dialog. [compact] is the 327px phone version (Attention).
class FieldModal extends StatelessWidget {
  const FieldModal({
    super.key,
    required this.title,
    this.icon,
    this.meta,
    this.body,
    this.actions = const [],
    this.compact = true,
    this.iconName,
  });

  final String title;
  final FieldModalIcon? icon;

  /// Replaces the tone's default glyph (e.g. log-out on a warning circle).
  final String? iconName;
  final String? meta;
  final String? body;

  /// Buttons; in compact mode they stretch to equal width.
  final List<Widget> actions;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final iconBox = compact ? 44.0 : 60.0;
    final textStyle = (compact ? FieldText.captionMedium : FieldText.body10)
        .copyWith(color: FieldColors.textSecondary);
    Widget? iconWidget;
    if (icon != null) {
      final (bg, fg, name) = switch (icon!) {
        FieldModalIcon.success => (FieldColors.successSoft, FieldColors.success, FieldIcons.check),
        FieldModalIcon.warning => (FieldColors.warningSoft, FieldColors.warning, FieldIcons.alert),
        FieldModalIcon.error => (FieldColors.errorSoft, FieldColors.error, FieldIcons.x),
      };
      iconWidget = Container(
        width: iconBox,
        height: iconBox,
        margin: const EdgeInsets.only(bottom: FieldSpace.s4),
        decoration: BoxDecoration(color: bg, shape: BoxShape.circle),
        alignment: Alignment.center,
        child: FieldIcon(iconName ?? name, size: compact ? FieldSize.iconMd : 36, color: fg),
      );
    }
    return Semantics(
      scopesRoute: true,
      explicitChildNodes: true,
      namesRoute: true,
      label: title,
      child: Container(
        constraints: BoxConstraints(maxWidth: compact ? 327 : 441),
        padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s6, vertical: FieldSpace.s5),
        decoration: BoxDecoration(
          color: FieldColors.surface,
          border: Border.all(color: FieldColors.borderDefault),
          borderRadius: BorderRadius.circular(FieldRadius.xl4),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (iconWidget != null) iconWidget,
            Text(title, textAlign: TextAlign.center, style: compact ? FieldText.body8 : FieldText.h7),
            const SizedBox(height: FieldSpace.s1),
            if (meta != null) Text(meta!, textAlign: TextAlign.center, style: textStyle),
            if (body != null)
              Padding(
                padding: const EdgeInsets.only(top: FieldSpace.s1),
                child: Text(body!, textAlign: TextAlign.center, style: textStyle),
              ),
            if (actions.isNotEmpty) ...[
              const SizedBox(height: 28),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  for (var i = 0; i < actions.length; i++) ...[
                    if (i > 0) const SizedBox(width: FieldSpace.s3),
                    compact ? Expanded(child: actions[i]) : actions[i],
                  ],
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Blocking "please wait" box: spinner and one line (e.g. "Loading app data").
/// Show it with [showFieldModal] (`dismissible: false`) or any dialog route.
class FieldLoadingModal extends StatelessWidget {
  const FieldLoadingModal({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      liveRegion: true,
      label: text,
      child: Container(
        constraints: const BoxConstraints(maxWidth: 327),
        padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s6, vertical: FieldSpace.s5),
        decoration: BoxDecoration(
          color: FieldColors.surface,
          border: Border.all(color: FieldColors.borderDefault),
          borderRadius: BorderRadius.circular(FieldRadius.xl4),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          const FieldSpinner(),
          const SizedBox(width: FieldSpace.s3),
          Flexible(child: ExcludeSemantics(child: Text(text, style: FieldText.body10))),
        ]),
      ),
    );
  }
}

/// Shows [builder]'s widget (usually a [FieldModal]) centred over a scrim.
Future<T?> showFieldModal<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  bool dismissible = true,
  String? barrierLabel,
}) {
  return showGeneralDialog<T>(
    context: context,
    barrierDismissible: dismissible,
    barrierLabel: barrierLabel ?? MaterialLocalizations.of(context).modalBarrierDismissLabel,
    barrierColor: FieldColors.scrim,
    transitionDuration: const Duration(milliseconds: 150),
    pageBuilder: (context, _, __) => SafeArea(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s6),
          child: Material(type: MaterialType.transparency, child: builder(context)),
        ),
      ),
    ),
    transitionBuilder: (context, anim, _, child) => FadeTransition(opacity: anim, child: child),
  );
}

/// Panel content for [showFieldBottomSheet]: handle, title, optional header
/// link (e.g. "Clear all"), body, and an action bar.
class FieldBottomSheet extends StatelessWidget {
  const FieldBottomSheet({
    super.key,
    required this.child,
    this.title,
    this.headerActionLabel,
    this.onHeaderAction,
    this.actions = const [],
  });

  final String? title;
  final String? headerActionLabel;
  final VoidCallback? onHeaderAction;
  final Widget child;

  /// Usually Secondary + Primary; they share the width equally.
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final safeBottom = MediaQuery.paddingOf(context).bottom;
    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: Container(
        decoration: const BoxDecoration(
          color: FieldColors.surface,
          borderRadius: BorderRadius.vertical(top: Radius.circular(FieldRadius.xl3)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(FieldSpace.s4),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Center(
                      child: Container(
                        width: 80,
                        height: 4,
                        margin: const EdgeInsets.only(bottom: FieldSpace.s3),
                        decoration: BoxDecoration(
                          color: FieldColors.neutral950,
                          borderRadius: BorderRadius.circular(FieldRadius.full),
                        ),
                      ),
                    ),
                    if (title != null || headerActionLabel != null) ...[
                      Row(children: [
                        Expanded(
                          child: Semantics(
                            header: true,
                            child: Text(title ?? '', style: FieldText.body8),
                          ),
                        ),
                        if (headerActionLabel != null)
                          FieldPressable(
                            onTap: onHeaderAction,
                            semanticLabel: headerActionLabel,
                            builder: (_, __) => Text(
                              headerActionLabel!,
                              style: FieldText.body10.copyWith(
                                color: onHeaderAction == null
                                    ? FieldColors.textDisabled
                                    : FieldColors.actionPrimary,
                              ),
                            ),
                          ),
                      ]),
                      const SizedBox(height: FieldSpace.s3),
                    ],
                    child,
                  ],
                ),
              ),
            ),
            if (actions.isNotEmpty)
              Container(
                padding: EdgeInsets.fromLTRB(
                    FieldSpace.s4, FieldSpace.s4, FieldSpace.s4, FieldSpace.s4 + safeBottom),
                decoration: const BoxDecoration(
                  color: FieldColors.surface,
                  boxShadow: FieldShadows.sheet,
                ),
                child: Row(children: [
                  for (var i = 0; i < actions.length; i++) ...[
                    if (i > 0) const SizedBox(width: FieldSpace.s3),
                    Expanded(child: actions[i]),
                  ],
                ]),
              )
            else
              SizedBox(height: safeBottom),
          ],
        ),
      ),
    );
  }
}

/// Slides [builder]'s widget (usually a [FieldBottomSheet]) up over a scrim.
Future<T?> showFieldBottomSheet<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  bool dismissible = true,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    isDismissible: dismissible,
    enableDrag: dismissible,
    useSafeArea: true,
    backgroundColor: const Color(0x00000000),
    barrierColor: FieldColors.scrim,
    elevation: 0,
    builder: builder,
  );
}
