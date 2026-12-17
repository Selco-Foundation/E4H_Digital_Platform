import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';

import '../i18n/download_text.dart';
import '../../utils/utils.dart';
import '../i18n/installations_text.dart';
import '../i18n/ui_text.dart';
import 'installation_item.dart';

/// Builds the design's card for one record, with the actions its status allows.
class InstallationCardView extends StatelessWidget {
  const InstallationCardView({
    super.key,
    required this.facts,
    required this.status,
    required this.progress,
    required this.expanded,
    required this.onToggle,
    required this.onOpen,
    required this.bookmarked,
    required this.bookmarkBusy,
    required this.onBookmark,
    this.submitting = false,
    this.onSubmitNow,
    this.onDownload,
    this.downloading = false,
  });

  final InstallationFacts facts;
  final InstallationStatus status;
  final double progress;
  final bool expanded;
  final VoidCallback onToggle;
  final VoidCallback onOpen;
  final bool bookmarked;
  final bool bookmarkBusy;
  final VoidCallback? onBookmark;
  final bool submitting;
  final VoidCallback? onSubmitNow;
  final VoidCallback? onDownload;

  /// The report PDF is being saved (Download shows a spinner).
  final bool downloading;

  @override
  Widget build(BuildContext context) {
    final (chip, tone) = chipOf(status);
    String t(UiText x) => context.ui(x);
    FieldButton primary(UiText label, VoidCallback? on, {bool busy = false}) =>
        FieldButton(label: t(label), onPressed: on, processing: busy, fullWidth: true);
    FieldButton secondary(UiText label, VoidCallback? on) =>
        FieldButton.secondary(label: t(label), onPressed: on, fullWidth: true);

    final actions = switch (status) {
      InstallationStatus.fresh => [primary(InstallationsText.startInstallation, onOpen)],
      InstallationStatus.inProgress => [primary(InstallationsText.continueInstallation, onOpen)],
      InstallationStatus.waitingSync => [
        secondary(InstallationsText.openReport, onOpen),
        primary(submitting ? InstallationsText.sending : InstallationsText.submitNow, onSubmitNow, busy: submitting),
      ],
      InstallationStatus.rejected => [primary(InstallationsText.fixAndResubmit, onOpen)],
      InstallationStatus.pending => [primary(InstallationsText.viewSummary, onOpen)],
      InstallationStatus.review => [primary(InstallationsText.review, onOpen)],
      InstallationStatus.approved => [
        secondary(InstallationsText.viewSummary, onOpen),
        primary(downloading ? DownloadText.downloading : InstallationsText.download, onDownload, busy: downloading),
      ],
    };

    final start = facts.start;
    return FieldInstallationCard(
      title: facts.name,
      place: facts.place,
      statusLabel: t(chip),
      statusTone: tone,
      expanded: expanded,
      onToggle: onToggle,
      expandLabel: t(InstallationsText.expand),
      collapseLabel: t(InstallationsText.collapse),
      bookmarked: bookmarked,
      bookmarkBusy: bookmarkBusy,
      onBookmark: onBookmark,
      bookmarkLabel: t(InstallationsText.bookmark),
      removeBookmarkLabel: t(InstallationsText.removeBookmark),
      alert: status == InstallationStatus.rejected ? facts.wf.workflow?.comment : null,
      titleIcon: isRectificationSite(facts.wf) ? FieldIcons.wrench : null,
      details: [
        if (facts.system.isNotEmpty) (t(InstallationsText.solarSystem), facts.system),
        if (facts.project.isNotEmpty) (t(InstallationsText.project), facts.project),
        if (facts.state.isNotEmpty) (t(InstallationsText.state), facts.state),
        if (start != null) (t(InstallationsText.startDate), fieldDateText(start)),
      ],
      progress: status == InstallationStatus.inProgress ? progress : null,
      progressCaption: t(InstallationsText.filled),
      actions: actions,
    );
  }
}
