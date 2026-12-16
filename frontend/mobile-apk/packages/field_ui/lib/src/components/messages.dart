import 'package:flutter/material.dart';

import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';

enum FieldTone { info, success, warning, error }

/// Result of an action: tinted box, 4px left bar, bold title, one line.
class FieldToast extends StatelessWidget {
  const FieldToast({super.key, required this.title, this.body, this.tone = FieldTone.info});

  final String title;
  final String? body;
  final FieldTone tone;

  @override
  Widget build(BuildContext context) {
    final (bg, bar, icon) = switch (tone) {
      FieldTone.info => (FieldColors.infoSurface, FieldColors.infoBorder, FieldIcons.info),
      FieldTone.success => (FieldColors.successSurface, FieldColors.successBorder, FieldIcons.circleCheck),
      FieldTone.warning => (FieldColors.alertSurface, FieldColors.warning, FieldIcons.alert),
      FieldTone.error => (FieldColors.errorSurface, FieldColors.error, FieldIcons.alertCircle),
    };
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        constraints: const BoxConstraints(maxWidth: 400),
        padding: const EdgeInsets.symmetric(horizontal: FieldSpace.s4, vertical: FieldSpace.s3),
        decoration: BoxDecoration(color: bg, border: Border(left: BorderSide(color: bar, width: 4))),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(padding: const EdgeInsets.only(top: 1), child: FieldIcon(icon, color: bar)),
          const SizedBox(width: FieldSpace.s3),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
              Text(title, style: FieldText.body11),
              if (body != null) Text(body!, style: FieldText.body9),
            ]),
          ),
        ]),
      ),
    );
  }
}

/// Shows a [FieldToast] floating near the bottom of the screen.
void showFieldToast(
  BuildContext context, {
  required String title,
  String? body,
  FieldTone tone = FieldTone.info,
  Duration duration = const Duration(seconds: 4),
}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) return;
  messenger
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(
      content: FieldToast(title: title, body: body, tone: tone),
      backgroundColor: const Color(0x00000000),
      elevation: 0,
      padding: EdgeInsets.zero,
      behavior: SnackBarBehavior.floating,
      margin: const EdgeInsets.fromLTRB(FieldSpace.s6, 0, FieldSpace.s6, FieldSpace.s4),
      duration: duration,
    ));
}

/// Inline warning about a consequence, before the user acts.
class FieldAlert extends StatelessWidget {
  const FieldAlert(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(FieldSpace.s3),
      decoration: BoxDecoration(
        color: FieldColors.alertSurface,
        border: Border.all(color: FieldColors.alertBorder),
        borderRadius: BorderRadius.circular(FieldRadius.xs),
      ),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const FieldIcon(FieldIcons.alert, color: FieldColors.warning),
        const SizedBox(width: FieldSpace.s2),
        Expanded(child: Text(text, style: FieldText.caption)),
      ]),
    );
  }
}

/// Something that stays true while the page is open. [hint] renders the
/// box-less variant (14/21 tertiary text under a page title).
class FieldNotice extends StatelessWidget {
  const FieldNotice(this.text, {super.key, this.tone = FieldTone.info, this.icon})
      : hint = false;

  const FieldNotice.hint(this.text, {super.key})
      : hint = true,
        tone = FieldTone.info,
        icon = null;

  final String text;
  final FieldTone tone;
  final String? icon;
  final bool hint;

  @override
  Widget build(BuildContext context) {
    if (hint) return Text(text, style: FieldText.body9.copyWith(color: FieldColors.textTertiary));
    final (bg, border, fg, defaultIcon) = switch (tone) {
      FieldTone.info => (FieldColors.surfaceAccent, FieldColors.primary200, FieldColors.primary600, FieldIcons.circleCheck),
      FieldTone.success => (FieldColors.successSoft, FieldColors.successSoftBorder, FieldColors.success, FieldIcons.circleCheck),
      FieldTone.warning => (FieldColors.alertSurface, FieldColors.alertBorder, FieldColors.warning, FieldIcons.alert),
      FieldTone.error => (FieldColors.errorSoft, FieldColors.errorSoftBorder, FieldColors.error, FieldIcons.alertCircle),
    };
    return Container(
      padding: const EdgeInsets.all(FieldSpace.s3),
      decoration: BoxDecoration(
        color: bg,
        border: Border.all(color: border),
        borderRadius: BorderRadius.circular(FieldRadius.md),
      ),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(
          padding: const EdgeInsets.only(top: 1),
          child: FieldIcon(icon ?? defaultIcon, size: FieldSize.iconSm, color: fg),
        ),
        const SizedBox(width: FieldSpace.s3),
        Expanded(child: Text(text, style: FieldText.caption)),
      ]),
    );
  }
}

/// Design "rejnote" / "fixnote" on the report hub: bold [title], [body] and an
/// optional grey [hint] ("Fix the steps marked Needs fix, then resubmit.").
/// [FieldTone.error] = rejected, [FieldTone.success] = all fixes done.
class FieldStatusNote extends StatelessWidget {
  const FieldStatusNote({super.key, required this.title, required this.body, this.hint, this.tone = FieldTone.error});

  final String title;
  final String body;
  final String? hint;
  final FieldTone tone;

  @override
  Widget build(BuildContext context) {
    final (bg, border, fg, icon) = switch (tone) {
      FieldTone.success => (FieldColors.successSoft, FieldColors.successSoftBorder, FieldColors.success, FieldIcons.circleCheck),
      FieldTone.warning => (FieldColors.alertSurface, FieldColors.alertBorder, FieldColors.warning, FieldIcons.alert),
      FieldTone.info => (FieldColors.surfaceAccent, FieldColors.primary200, FieldColors.primary600, FieldIcons.circleCheck),
      FieldTone.error => (FieldColors.errorSoft, FieldColors.errorSoftBorder, FieldColors.error, FieldIcons.alert),
    };
    return Semantics(
      liveRegion: true,
      child: Container(
        padding: const EdgeInsets.all(FieldSpace.s3),
        decoration: BoxDecoration(
          color: bg,
          border: Border.all(color: border),
          borderRadius: BorderRadius.circular(FieldRadius.md),
        ),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(padding: const EdgeInsets.only(top: 1), child: FieldIcon(icon, size: 18, color: fg)),
          const SizedBox(width: FieldSpace.s3),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: FieldText.captionSemibold),
              if (body.isNotEmpty) ...[
                const SizedBox(height: 2),
                Text(body, style: FieldText.caption),
              ],
              if (hint != null) ...[
                const SizedBox(height: FieldSpace.s1),
                Text(hint!, style: FieldText.caption.copyWith(color: FieldColors.neutral600)),
              ],
            ]),
          ),
        ]),
      ),
    );
  }
}

/// Design "err-msg rev": red "Reviewer: <note>" under a flagged field or card.
class FieldReviewerNote extends StatelessWidget {
  const FieldReviewerNote(this.text, {super.key, this.label = 'Reviewer:'});

  final String text;

  /// Bold lead-in, already translated.
  final String label;

  @override
  Widget build(BuildContext context) {
    final style = FieldText.caption.copyWith(color: FieldColors.error);
    return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const Padding(padding: EdgeInsets.only(top: 2), child: FieldIcon(FieldIcons.alert, size: 13, color: FieldColors.error)),
      const SizedBox(width: FieldSpace.s1),
      Expanded(
        child: Text.rich(TextSpan(style: style, children: [
          TextSpan(text: '$label ', style: style.copyWith(fontWeight: FontWeight.w600)),
          TextSpan(text: text),
        ])),
      ),
    ]);
  }
}
