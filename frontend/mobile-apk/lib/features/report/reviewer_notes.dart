import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';

import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';
import 'rejection.dart';

/// The reviewer's notes for a flagged step, one red "Reviewer: …" line each.
class ReviewerNotes extends StatelessWidget {
  const ReviewerNotes(this.notes, {super.key});

  final List<ReviewerNote> notes;

  @override
  Widget build(BuildContext context) {
    final label = context.ui(ReportText.reviewer);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      for (final (i, n) in notes.indexed) ...[
        if (i > 0) const SizedBox(height: FieldSpace.s2),
        FieldReviewerNote(n.label == null ? n.text : '${n.label}: ${n.text}', label: label),
      ],
    ]);
  }
}
