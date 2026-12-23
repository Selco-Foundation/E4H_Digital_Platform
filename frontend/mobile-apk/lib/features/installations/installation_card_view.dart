import 'package:field_ui/field_ui.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import '../../blocs/app_init/app_init.dart';
import '../../model/mdms/mdms.dart';
import '../../model/solution_design_type/solution_design_type.dart';
import '../../model/system/system.dart';
import '../../utils/extensions.dart';

import '../i18n/report_text.dart';
import '../i18n/download_text.dart';
import '../new_ui_flags.dart';
import '../../utils/utils.dart';
import '../i18n/installations_text.dart';
import '../i18n/ui_text.dart';
import 'installation_item.dart';
import '../report/rejection.dart';
import '../../model/activity_facility_workflow/activity_facility_workflow.dart';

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
      // Download is off (kNewUiDownloadReports): the old UI has none.
      InstallationStatus.approved when !kNewUiDownloadReports => [primary(InstallationsText.viewSummary, onOpen)],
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
      alert: status == InstallationStatus.rejected ? rejectionCardText(facts.wf) : null,
      titleIcon: isRectificationSite(facts.wf) ? FieldIcons.wrench : null,
      titleIconLabel: isRectificationSite(facts.wf) ? context.ui(ReportText.rectificationLabel) : null,
      details: [
        if (facts.system.isNotEmpty || facts.systemType.isNotEmpty) (t(InstallationsText.solarSystem), solarSystemText(context, facts)),
        if (facts.project.isNotEmpty) (t(InstallationsText.project), facts.project),
        if (facts.state.isNotEmpty) (t(InstallationsText.state), facts.state),
        // The old list showed the start date (scheduledAt) on every card,
        // new ones too; the final prototype's "-" for new jobs confused
        // testers ("Start date is not coming").
        (t(InstallationsText.startDate), start == null ? '-' : fieldDateText(start)),
      ],
      progress: status == InstallationStatus.inProgress ? progress : null,
      progressCaption: t(InstallationsText.filled),
      actions: actions,
    );
  }
}

/// The facility keeps the system as a code (PHC_NO_DELIVERY_NO_COLDCHAIN_LAB).
/// Shows the MDMS solution design name, else its translation, else the code
/// in words, never the raw code.
String systemDisplayName(BuildContext context, String code) {
  final designs = context.read<AppInitialization>().state.maybeWhen<List<Mdms<SolutionDesignType>>>(
    initialized: (_, __, ___, ____, _____, ______, sd, _______) => sd,
    orElse: () => const [],
  );
  for (final d in designs) {
    if (d.data.code == code && d.data.name.trim().isNotEmpty) return d.data.name.trim();
  }
  final translated = context.translate(code);
  if (translated != code) return translated;
  return humanizeCode(code);
}

/// The system type code (`system_code`, e.g. AC_OFF_GRID) of a solution
/// design, from the app data; '' when unknown.
String designSystemCode(BuildContext context, String design) {
  final designs = context.read<AppInitialization>().state.maybeWhen<List<Mdms<SolutionDesignType>>>(
    initialized: (_, __, ___, ____, _____, ______, sd, _______) => sd,
    orElse: () => const [],
  );
  for (final d in designs) {
    if (d.data.code == design) return d.data.systemCode.trim();
  }
  return '';
}

/// ONLY_LIGHT_FAN -> "Only light fan".
String humanizeCode(String code) {
  if (!code.contains('_') && code != code.toUpperCase()) return code;
  final words = code.split('_').where((w) => w.isNotEmpty).map((w) => w.toLowerCase()).toList();
  if (words.isEmpty) return code;
  words[0] = words[0][0].toUpperCase() + words[0].substring(1);
  return words.join(' ');
}

/// "Solar System:" value: the system type and the total capacity
/// ("(3.5 kWp), DC", the prototype's order). Falls back to the solution design
/// when the plan has no system type.
String solarSystemText(BuildContext context, InstallationFacts facts) {
  final type = facts.systemType.isEmpty ? '' : systemTypeName(context, facts.systemType);
  final cap = capacityText(facts.capacity);
  // Prototype: "(3.5 kWp), AC offgrid": capacity in brackets, a comma, then
  // the type.
  final parts = [if (cap.isNotEmpty) '($cap)', type].where((e) => e.isNotEmpty).toList();
  if (parts.isNotEmpty) return parts.join(', ');
  return facts.system.isEmpty ? '' : systemDisplayName(context, facts.system);
}

/// "3.5" -> "3.5 kWp"; a value that already has its unit stays as it is (web rule).
String capacityText(String raw) {
  final v = raw.trim();
  if (v.isEmpty) return '';
  return RegExp(r'\bkwp?\b', caseSensitive: false).hasMatch(v) ? v : '$v kWp';
}

/// The MDMS system name for a system type code, else its translation, else
/// the code in words.
String systemTypeName(BuildContext context, String code) {
  final systems = context.read<AppInitialization>().state.maybeWhen<List<Mdms<SystemData>>>(
    initialized: (_, __, ___, system, ____, _____, ______, _______) => system,
    orElse: () => const [],
  );
  for (final m in systems) {
    for (final s in m.data.system) {
      if (s.code == code && s.name.trim().isNotEmpty) return s.name.trim();
    }
  }
  final translated = context.translate(code);
  return translated != code ? translated : humanizeCode(code);
}

/// Rejected card (prototype): the reviewer's reason in red under the place.
/// The overall comment if there is one, else the reasons of the latest
/// review (the same ones the report screen shows), else their notes.
String? rejectionCardText(ActivityFacilityWorkflow wf) {
  final r = readRejection(wf);
  if (r == null) return null;
  if (r.reason.trim().isNotEmpty) return r.reason.trim();
  final notes = {for (final l in r.notes.values) for (final n in l) n.text.trim()}..remove('');
  return notes.isEmpty ? null : notes.join('; ');
}

