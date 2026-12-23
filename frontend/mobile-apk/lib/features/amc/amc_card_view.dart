import 'package:field_ui/field_ui.dart';
import 'package:flutter/material.dart';

import '../i18n/amc_text.dart';
import '../i18n/installations_text.dart';
import '../i18n/ui_text.dart';
import 'amc_item.dart';
import 'amc_rejection.dart';

/// One AMC visit card (final prototype), used by the AMC list and
/// Bookmarked: Solar System, Last Service, Due Date (open visits; "· Today")
/// or Approved date, a red Delayed chip when overdue, the reviewer's first
/// reason (rejected) or "get the code" line (pending code), Filled % while
/// in progress, and the next action.
class AmcCardView extends StatelessWidget {
  const AmcCardView({
    super.key,
    required this.facts,
    required this.status,
    required this.expanded,
    required this.onToggle,
    required this.onOpen,
    this.progress = 0,
    this.failedSend = false,
    this.bookmarked = false,
    this.bookmarkBusy = false,
    this.onBookmark,
    this.onResend,
  });

  final AmcFacts facts;
  final AmcStatus status;
  final double progress;
  final bool failedSend;
  final bool expanded;
  final VoidCallback onToggle;
  final bool bookmarked;
  final bool bookmarkBusy;
  final VoidCallback? onBookmark;
  final VoidCallback onOpen;

  /// A failed send of an in-progress visit: send it again.
  final VoidCallback? onResend;

  @override
  Widget build(BuildContext context) {
    final f = facts;
    final (chip, tone) = amcCardChip(status, late: f.late());
    String t(UiText x) => context.ui(x);
    FieldButton primary(UiText label) => FieldButton(label: t(label), onPressed: onOpen, fullWidth: true);
    final actions = switch (status) {
      AmcStatus.fresh => [primary(AmcText.startReport)],
      AmcStatus.inProgress => [
        if (failedSend && onResend != null)
          FieldButton.secondary(label: t(AmcText.sendAgain), onPressed: onResend, fullWidth: true),
        primary(AmcText.continueReport),
      ],
      AmcStatus.pendingCode => [primary(AmcText.enterCode)],
      AmcStatus.rejected => [primary(InstallationsText.fixAndResubmit)],
      AmcStatus.pending || AmcStatus.approved => [primary(InstallationsText.viewSummary)],
    };
    final open = status == AmcStatus.fresh || status == AmcStatus.inProgress;
    final due = f.due;
    final dueText = due == null
        ? null
        : f.dueToday()
        ? context.uiArgs(AmcText.dueTodayDate, {'date': fieldDateText(due.toLocal())})
        : fieldDateText(due.toLocal());
    final reasons = status == AmcStatus.rejected ? amcRejectionReasons(f.visit) : const <AmcRejectionReason>[];
    final system = amcSystemText(context, f);
    final date = f.date;
    return FieldInstallationCard(
      title: f.name,
      place: f.place,
      statusLabel: t(chip),
      statusTone: tone,
      alert: switch (status) {
        AmcStatus.rejected when reasons.isNotEmpty => reasons.first.reason,
        AmcStatus.pendingCode => t(AmcText.codeLine),
        _ => null,
      },
      alertWarning: status == AmcStatus.pendingCode,
      expanded: expanded,
      onToggle: onToggle,
      expandLabel: t(InstallationsText.expand),
      collapseLabel: t(InstallationsText.collapse),
      bookmarked: bookmarked,
      bookmarkBusy: bookmarkBusy,
      onBookmark: onBookmark,
      bookmarkLabel: t(AmcText.bookmark),
      removeBookmarkLabel: t(AmcText.removeBookmark),
      details: [
        if (system.isNotEmpty) (t(InstallationsText.solarSystem), system),
        // Old inbox card: "AMC Number  2 / 4" (visit / visits in the AMC).
        (t(AmcText.amcNumber), f.amcNumber),
        (t(AmcText.lastService), f.lastService == null ? t(AmcText.noServiceYet) : fieldDateText(f.lastService!.toLocal())),
        if (open && dueText != null) (t(AmcText.dueDate), dueText),
        if (status == AmcStatus.approved && date != null) (t(AmcText.approvedDate), fieldDateText(date)),
      ],
      progress: status == AmcStatus.inProgress ? progress : null,
      progressCaption: status == AmcStatus.inProgress ? t(InstallationsText.filled) : null,
      actions: actions,
    );
  }
}
