import 'dart:convert';

import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../../model/comment/comment.dart';
import '../../model/transaction/transaction.dart';
import '../i18n/report_text.dart';
import '../i18n/ui_text.dart';

/// One rejection reason: a reason from `Installation.RejectionReasons` and/or
/// a free comment (old send-back pop-up: at least one of the two).
class RejectReason {
  const RejectReason(this.reason, this.comment);

  final String reason;
  final String comment;

  bool get isEmpty => reason.trim().isEmpty && comment.trim().isEmpty;
}

/// The old send-back transaction: one comment per reason, each
/// `{"reason", "comment"}` as JSON, tagged with the unit type ("Battery",
/// "Inverter", "Panel"), as `asset_summary.dart` sent it.
Map<String, dynamic> rejectTransaction({
  required String activityFacilityId,
  required String unitCode,
  required List<RejectReason> reasons,
}) {
  final type = unitCode.isEmpty ? '' : unitCode[0].toUpperCase() + unitCode.substring(1).toLowerCase();
  return Transaction(
    activityFacilityId: activityFacilityId,
    comments: [
      for (final r in reasons.where((r) => !r.isEmpty))
        Comment(
          commentMessage: jsonEncode({'reason': r.reason.trim(), 'comment': r.comment.trim()}),
          assetType: type,
        ),
    ],
  ).toJson();
}

/// Sheet asking why a unit is sent back. Returns the reasons, or null on
/// Back. [reasons]: (MDMS reason name, as sent; its text on screen).
Future<List<RejectReason>?> showRejectSheet(
  BuildContext context, {
  required String unitTitle,
  required List<(String, String)> reasons,
}) =>
    showFieldBottomSheet<List<RejectReason>>(
      context,
      builder: (_) => _RejectSheet(unitTitle: unitTitle, reasons: reasons),
    );

class _Entry {
  String? reason;
  final comment = TextEditingController();
}

class _RejectSheet extends StatefulWidget {
  const _RejectSheet({required this.unitTitle, required this.reasons});

  final String unitTitle;
  final List<(String, String)> reasons;

  @override
  State<_RejectSheet> createState() => _RejectSheetState();
}

class _RejectSheetState extends State<_RejectSheet> {
  final _entries = [_Entry()];
  bool _showError = false;

  @override
  void dispose() {
    for (final e in _entries) {
      e.comment.dispose();
    }
    super.dispose();
  }

  List<RejectReason> get _filled => [
    for (final e in _entries)
      if (!RejectReason(e.reason ?? '', e.comment.text).isEmpty) RejectReason(e.reason ?? '', e.comment.text),
  ];

  void _submit() {
    final filled = _filled;
    if (filled.isEmpty) {
      setState(() => _showError = true);
      return;
    }
    Navigator.of(context).pop(filled);
  }

  @override
  Widget build(BuildContext context) {
    final options = [for (final (value, text) in widget.reasons) FieldOption(value, text)];
    return FieldBottomSheet(
      title: '${context.ui(ReportText.rejectTitle)} · ${widget.unitTitle}',
      actions: [
        FieldButton(
          label: context.ui(ReportText.rejectBack),
          variant: FieldButtonVariant.secondary,
          onPressed: () => Navigator.of(context).pop(),
        ),
        FieldButton(label: context.ui(ReportText.rejectSubmit), onPressed: _submit),
      ],
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final (i, e) in _entries.indexed) ...[
            if (i > 0) const SizedBox(height: FieldSpace.s4),
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: FieldDropdown<String>(
                    label: context.ui(ReportText.rejectReason),
                    placeholder: context.ui(ReportText.select),
                    options: options,
                    value: e.reason,
                    onChanged: (v) => setState(() {
                      e.reason = v;
                      _showError = false;
                    }),
                  ),
                ),
                if (_entries.length > 1)
                  FieldIconButton(
                    icon: FieldIcons.trash,
                    label: context.ui(ReportText.rejectRemove),
                    onPressed: () => setState(() {
                      _entries.remove(e);
                      e.comment.dispose();
                    }),
                  ),
              ],
            ),
            const SizedBox(height: FieldSpace.s2),
            FieldInput(
              label: context.ui(ReportText.rejectDetails),
              placeholder: context.ui(ReportText.rejectDetailsHint),
              controller: e.comment,
              maxLines: 3,
              onChanged: (_) {
                if (_showError) setState(() => _showError = false);
              },
            ),
          ],
          const SizedBox(height: FieldSpace.s3),
          Center(
            child: FieldButton(
              label: context.ui(ReportText.rejectAddReason),
              variant: FieldButtonVariant.tertiary,
              onPressed: () => setState(() => _entries.add(_Entry())),
            ),
          ),
          if (_showError) FieldHelperText(error: context.ui(ReportText.rejectNeedReason)),
        ],
      ),
    );
  }
}
