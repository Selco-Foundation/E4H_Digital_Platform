import 'package:flutter/material.dart';

import '../components/buttons.dart';
import '../components/progress.dart';
import '../foundation/colors.dart';
import '../foundation/dimens.dart';
import '../foundation/icons.dart';
import '../foundation/typography.dart';

/// Full-screen dark viewer for a photo or a PDF: close button and file name
/// on top, an optional [caption] on the right ("Page 2 of 5"), and [child]
/// (the image or the PDF view) filling the rest. [message] replaces the
/// child (e.g. "Could not open the file"); [loading] shows a spinner.
class FieldViewerScreen extends StatelessWidget {
  const FieldViewerScreen({
    super.key,
    required this.title,
    required this.closeLabel,
    required this.onClose,
    this.caption,
    this.child,
    this.message,
    this.loading = false,
  });

  final String title;
  final String closeLabel;
  final VoidCallback onClose;
  final String? caption;
  final Widget? child;
  final String? message;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final Widget body;
    if (loading) {
      body = const Center(child: FieldSpinner(color: FieldColors.textOnPrimary));
    } else if (message != null || child == null) {
      body = Center(
        child: Padding(
          padding: const EdgeInsets.all(FieldSpace.s6),
          child: Text(
            message ?? '',
            textAlign: TextAlign.center,
            style: FieldText.body9.copyWith(color: FieldColors.textOnPrimary),
          ),
        ),
      );
    } else {
      body = child!;
    }
    return ColoredBox(
      color: FieldColors.cameraBg,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(FieldSpace.s1, 0, FieldSpace.s3, FieldSpace.s2),
              child: Row(
                children: [
                  FieldIconButton(
                    icon: FieldIcons.x,
                    label: closeLabel,
                    color: FieldColors.textOnPrimary,
                    onPressed: onClose,
                  ),
                  const SizedBox(width: FieldSpace.s1),
                  Expanded(
                    child: Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: FieldText.body10.copyWith(color: FieldColors.textOnPrimary),
                    ),
                  ),
                  if (caption != null) ...[
                    const SizedBox(width: FieldSpace.s2),
                    Text(caption!, style: FieldText.caption.copyWith(color: FieldColors.cameraTextMuted)),
                  ],
                ],
              ),
            ),
            Expanded(child: ColoredBox(color: FieldColors.cameraViewfinder, child: body)),
          ],
        ),
      ),
    );
  }
}
